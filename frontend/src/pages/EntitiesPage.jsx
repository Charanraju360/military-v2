import React, { useEffect, useState } from "react";
import { apiClient } from "../api/client";
import Navbar, { navigate } from "../components/Navbar";
import {
  EntitiesIcon,
  SearchIcon,
} from "../components/ui/Icons";

export default function EntitiesPage() {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedType, setSelectedType] = useState("");
  const [searchFilter, setSearchFilter] = useState("");

  useEffect(() => {
    const loadEvents = async () => {
      setLoading(true);
      try {
        const data = await apiClient.fetchEvents({ page: 1, page_size: 50 });
        setEvents(data.items || []);
      } catch (err) {
        console.error("Failed to load entities", err);
      } finally {
        setLoading(false);
      }
    };
    loadEvents();
  }, []);

  // Aggregate entities across events
  const entityMap = new Map();

  events.forEach((ev) => {
    (ev.entities || []).forEach((ent) => {
      const key = `${ent.type}:${ent.text.trim().toLowerCase()}`;
      if (!entityMap.has(key)) {
        entityMap.set(key, {
          text: ent.text.trim(),
          type: ent.type,
          count: 1,
          events: [ev],
        });
      } else {
        const existing = entityMap.get(key);
        existing.count += 1;
        if (!existing.events.some((e) => e.id === ev.id)) {
          existing.events.push(ev);
        }
      }
    });
  });

  let entitiesList = Array.from(entityMap.values()).sort(
    (a, b) => b.count - a.count
  );

  if (selectedType) {
    entitiesList = entitiesList.filter((e) => e.type === selectedType);
  }

  if (searchFilter.trim()) {
    const q = searchFilter.toLowerCase();
    entitiesList = entitiesList.filter((e) =>
      e.text.toLowerCase().includes(q)
    );
  }

  const types = ["ORG", "LOC", "PERSON", "MISC"];

  return (
    <div className="flex min-h-screen flex-col bg-canvas text-ink">
      <Navbar />

      <main className="mx-auto w-full max-w-7xl flex-1 space-y-4 px-4 py-5 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-4 border-b border-line pb-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-3xl space-y-2">
            <h1 className="font-serif text-xl font-light leading-tight tracking-tight text-ink sm:text-2xl">
              Extracted entities and actor directory
            </h1>
            <p className="text-sm leading-relaxed text-muted">
              Named defense entities, military organizations, operational
              theatres, and key figures extracted through NER during ingestion
              and clustering.
            </p>
          </div>

          <div className="inline-flex shrink-0 items-center gap-2 self-start rounded bg-subtle px-3 py-1.5 text-xs font-medium tabular-nums text-ink-soft lg:self-auto">
            <EntitiesIcon size={14} className="text-accent" />
            <span>{entitiesList.length} entities tracked</span>
          </div>
        </div>

        <section className="panel flex flex-col gap-4 p-3.5 sm:p-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <span className="text-xs font-medium text-ink-soft">
              Entity type
            </span>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setSelectedType("")}
                aria-pressed={selectedType === ""}
                className={`min-h-8 rounded border px-3 py-1.5 text-xs font-medium transition-colors ${
                  selectedType === ""
                    ? "border-accent bg-accent text-on-accent"
                    : "border-line bg-surface text-ink-soft hover:border-accent hover:bg-subtle"
                }`}
              >
                All
              </button>
              {types.map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setSelectedType(t)}
                  aria-pressed={selectedType === t}
                  className={`min-h-8 rounded border px-3 py-1.5 text-xs font-medium transition-colors ${
                    selectedType === t
                      ? "border-accent bg-accent text-on-accent"
                      : "border-line bg-surface text-ink-soft hover:border-accent hover:bg-subtle"
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          <div className="relative w-full lg:w-72">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted">
              <SearchIcon size={15} />
            </span>
            <input
              type="search"
              aria-label="Search entity name"
              placeholder="Search entity name..."
              value={searchFilter}
              onChange={(e) => setSearchFilter(e.target.value)}
              className="field-input pl-9"
            />
          </div>
        </section>

        {loading ? (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div key={i} className="panel h-32 animate-pulse space-y-2 p-4">
                <div className="h-4 w-1/3 rounded bg-subtle" />
                <div className="h-6 w-3/4 rounded bg-subtle" />
              </div>
            ))}
          </div>
        ) : entitiesList.length === 0 ? (
          <div className="panel space-y-2 p-6 text-center">
            <div className="mx-auto flex h-8 w-8 items-center justify-center rounded bg-accent-soft text-accent">
              <EntitiesIcon size={20} />
            </div>
            <h3 className="font-serif text-sm font-medium tracking-tight text-ink">
              No extracted entities found
            </h3>
            <p className="mx-auto max-w-md text-sm leading-relaxed text-muted">
              Entities are extracted automatically during pipeline ingestion and
              NER clustering phases.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {entitiesList.map((ent, idx) => (
              <article
                key={idx}
                className="panel flex flex-col gap-3 p-3.5 transition-colors hover:border-accent"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded border border-accent bg-accent-soft px-2 py-0.5 text-xs font-medium text-accent-strong">
                    {ent.type}
                  </span>
                  <span className="text-xs tabular-nums text-muted">
                    {ent.count} {ent.count === 1 ? "mention" : "mentions"}{" "}
                    across {ent.events.length}{" "}
                    {ent.events.length === 1 ? "event" : "events"}
                  </span>
                </div>

                <h3 className="truncate text-sm font-medium text-ink">
                  {ent.text}
                </h3>

                <div className="space-y-1.5 border-t border-line pt-3">
                  <span className="block text-xs font-medium text-muted">
                    Associated events
                  </span>
                  <div className="space-y-1">
                    {ent.events.slice(0, 2).map((ev) => (
                      <button
                        key={ev.id}
                        type="button"
                        onClick={() => navigate(`/events/${ev.id}`)}
                        className="block w-full truncate rounded px-1 py-0.5 text-left text-xs font-medium text-accent-strong transition-colors hover:bg-subtle hover:text-accent"
                      >
                        #{ev.id.slice(-6)}:{" "}
                        {ev.summary
                          ? ev.summary.slice(0, 50) + "…"
                          : "Event"}
                      </button>
                    ))}
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
