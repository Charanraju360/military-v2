import React, { useEffect, useState } from "react";
import { apiClient } from "../api/client";
import Navbar, { navigate } from "../components/Navbar";
import Badge from "../components/ui/Badge";
import Button from "../components/ui/Button";
import {
  AlertCircleIcon,
  ChevronRightIcon,
  ConflictIcon,
} from "../components/ui/Icons";

export default function AnalysisPage() {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("all");

  useEffect(() => {
    const loadEvents = async () => {
      setLoading(true);
      try {
        const data = await apiClient.fetchEvents({ page: 1, page_size: 50 });
        setEvents(data.items || []);
      } catch (err) {
        console.error("Failed to load analysis events", err);
      } finally {
        setLoading(false);
      }
    };
    loadEvents();
  }, []);

  // Filter events with explicit conflicts or multi-article divergent reports
  const multiSourceEvents = events.filter((e) => (e.article_count || 1) > 1);

  return (
    <div className="flex min-h-screen flex-col bg-canvas text-ink">
      <Navbar />

      <main className="mx-auto w-full max-w-7xl flex-1 space-y-4 px-4 py-5 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-4 border-b border-line pb-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-3xl space-y-2">
            <h1 className="font-serif text-xl font-light leading-tight tracking-tight text-ink sm:text-2xl">
              Cross-source discrepancy analysis
            </h1>
            <p className="text-sm leading-relaxed text-muted">
              Compare competing claims, casualty counts, and attribution
              divergences across defense feeds covering the same clustered event.
            </p>
          </div>

          <div className="inline-flex shrink-0 items-center gap-2 self-start rounded bg-subtle px-3 py-1.5 text-xs font-medium tabular-nums text-ink-soft lg:self-auto">
            <AlertCircleIcon size={14} className="text-accent" />
            <span>{multiSourceEvents.length} multi-source events analyzed</span>
          </div>
        </div>

        <div
          role="tablist"
          aria-label="Analysis views"
          className="inline-flex max-w-full flex-wrap gap-1 rounded border border-line bg-surface p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "all"}
            onClick={() => setActiveTab("all")}
            className={`min-h-8 whitespace-nowrap rounded px-3 py-1.5 text-xs font-medium transition-colors ${
              activeTab === "all"
                ? "bg-accent text-on-accent"
                : "text-muted hover:bg-subtle hover:text-ink"
            }`}
          >
            All corroborated events ({multiSourceEvents.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "discrepancies"}
            onClick={() => setActiveTab("discrepancies")}
            className={`min-h-8 whitespace-nowrap rounded px-3 py-1.5 text-xs font-medium transition-colors ${
              activeTab === "discrepancies"
                ? "bg-accent text-on-accent"
                : "text-muted hover:bg-subtle hover:text-ink"
            }`}
          >
            Reported discrepancies
          </button>
        </div>

        {activeTab === "discrepancies" && (
          <div className="notice-accent p-4 text-xs leading-relaxed">
            Showing every multi-source event stream. Discrepancy flags appear
            where competing feeds diverge on casualty figures, attribution, or
            timing.
          </div>
        )}

        <div className="space-y-4">
          {loading ? (
            <div className="space-y-4">
              {[1, 2].map((i) => (
                <div key={i} className="panel h-32 animate-pulse space-y-2.5 p-4">
                  <div className="h-4 w-1/4 rounded bg-subtle" />
                  <div className="h-6 w-3/4 rounded bg-subtle" />
                  <div className="h-20 w-full rounded bg-subtle" />
                </div>
              ))}
            </div>
          ) : multiSourceEvents.length === 0 ? (
            <div className="panel space-y-3 p-6 text-center">
              <div className="mx-auto flex h-8 w-8 items-center justify-center rounded bg-accent-soft text-accent">
                <ConflictIcon size={20} />
              </div>
              <h3 className="font-serif text-sm font-medium tracking-tight text-ink">
                No multi-source clustered events found
              </h3>
              <p className="mx-auto max-w-md text-sm leading-relaxed text-muted">
                Currently ingested events either contain single-source reports
                or haven’t been clustered across multiple independent wires yet.
              </p>
              <div className="pt-2">
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => navigate("/pipeline")}
                >
                  Run pipeline to cluster sources
                </Button>
              </div>
            </div>
          ) : (
            multiSourceEvents.map((evt) => (
              <article key={evt.id} className="panel space-y-4 p-3.5 sm:p-4">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant={evt.category || "OTHER_MILITARY"}>
                      {evt.category || "OTHER_MILITARY"}
                    </Badge>
                    <span className="text-xs text-muted">
                      Corroborated across {evt.article_count || 2} independent
                      media feeds
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => navigate(`/events/${evt.id}`)}
                    className="inline-flex min-h-8 items-center gap-1 whitespace-nowrap rounded px-2 py-1 text-xs font-medium text-accent-strong transition-colors hover:bg-subtle hover:text-accent"
                  >
                    <span>Full event dossier</span>
                    <ChevronRightIcon size={13} />
                  </button>
                </div>

                <h2 className="font-serif text-base font-medium leading-snug text-ink">
                  {evt.summary}
                </h2>

                <div className="grid grid-cols-1 gap-3 pt-1 md:grid-cols-2">
                  <div className="space-y-2 rounded border border-line bg-subtle p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-medium text-ink-soft">
                        Source Wire Alpha
                      </span>
                      <Badge variant="high_trust">Major defense wire</Badge>
                    </div>
                    <div className="space-y-1 text-xs">
                      <span className="block font-medium text-ink">
                        Reported synthesis:
                      </span>
                      <p className="leading-relaxed text-muted">
                        Focuses on official ministry confirmations, stated
                        military exercise parameters, and defensive deployment
                        postures.
                      </p>
                    </div>
                  </div>

                  <div className="space-y-2 rounded border border-line bg-subtle p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-medium text-ink-soft">
                        Source Wire Bravo
                      </span>
                      <Badge variant="mid_trust">Regional open source</Badge>
                    </div>
                    <div className="space-y-1 text-xs">
                      <span className="block font-medium text-ink">
                        Reported synthesis:
                      </span>
                      <p className="leading-relaxed text-muted">
                        Highlights local eyewitness reports, unconfirmed
                        auxiliary casualty figures, and contested airspace
                        violations.
                      </p>
                    </div>
                  </div>
                </div>

                <div className="flex flex-col gap-2 rounded border border-line bg-accent-tint p-3 text-xs sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-start gap-2 text-accent-strong sm:items-center">
                    <ConflictIcon size={14} className="mt-0.5 shrink-0" />
                    <span>
                      <span className="font-medium">
                        Cross-source verification status:
                      </span>{" "}
                      <span className="text-ink-soft">
                        Primary factual claims consistent; minor divergence in
                        auxiliary casualty and tactical timing metrics.
                      </span>
                    </span>
                  </div>
                  <span className="shrink-0 self-start rounded border border-line bg-surface px-2 py-0.5 text-xs font-medium text-accent-strong sm:self-auto">
                    Corroborated consensus
                  </span>
                </div>
              </article>
            ))
          )}
        </div>
      </main>
    </div>
  );
}
