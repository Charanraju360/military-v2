import React, { useEffect, useState } from "react";
import { apiClient } from "../api/client";
import Navbar, { navigate } from "../components/Navbar";
import Badge from "../components/ui/Badge";
import Button from "../components/ui/Button";
import {
  AlertTriangleIcon,
  CalendarIcon,
  LayersIcon,
  RefreshIcon,
} from "../components/ui/Icons";

export default function OverviewPage() {
  const [events, setEvents] = useState([]);
  const [sources, setSources] = useState([]);
  const [pipelineStatus, setPipelineStatus] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [eventsRes, sourcesRes, statusRes] = await Promise.allSettled([
        apiClient.fetchEvents({ page: 1, page_size: 10 }),
        apiClient.fetchSources(),
        apiClient.fetchPipelineStatus(),
      ]);

      if (eventsRes.status === "fulfilled") {
        setEvents(eventsRes.value.items || []);
      }
      if (sourcesRes.status === "fulfilled") {
        setSources(sourcesRes.value || []);
      }
      if (statusRes.status === "fulfilled") {
        setPipelineStatus(statusRes.value);
      }
    } catch (err) {
      setError(err.message || "Failed to load overview data.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const formatDate = (isoString) => {
    if (!isoString) return "N/A";
    try {
      return new Date(isoString).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      });
    } catch (_) {
      return isoString;
    }
  };

  const categoryCounts = events.reduce((acc, ev) => {
    const cat = ev.category || "OTHER_MILITARY";
    acc[cat] = (acc[cat] || 0) + 1;
    return acc;
  }, {});

  const totalArticles = events.reduce(
    (sum, ev) => sum + (ev.article_count || 1),
    0
  );

  const activeSources = sources.filter((s) => s.active !== false).length;
  const isRunning = Boolean(pipelineStatus?.running);

  return (
    <div className="flex min-h-screen flex-col bg-canvas text-ink">
      <Navbar />

      <main className="mx-auto w-full max-w-7xl flex-1 space-y-4 px-4 py-5 sm:px-6 lg:px-8">
        <section className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div className="max-w-2xl space-y-1.5">
              <h1 className="font-serif text-xl font-light leading-tight tracking-tight text-ink sm:text-2xl">
                Military OSINT intelligence overview
              </h1>
              <p className="max-w-xl text-sm leading-relaxed text-ink-soft">
                Continuous ingestion and hybrid clustering of open-source
                defense feeds, synthesized into multi-source briefs for
                analysts.
              </p>
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={loadData}
                disabled={loading}
              >
                <RefreshIcon
                  size={13}
                  className={loading ? "animate-spin" : ""}
                />
                <span>Refresh</span>
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={() => navigate("/events")}
              >
                <span>View all events</span>
              </Button>
            </div>
          </div>

          <dl className="grid grid-cols-2 gap-x-4 gap-y-4 border-y border-line py-3.5 lg:grid-cols-4">
            <div className="lg:border-l lg:border-line lg:pl-4 lg:first:border-l-0 lg:first:pl-0">
              <dt className="text-xs text-muted">Active clustered events</dt>
              <dd className="mt-0.5 font-serif text-xl font-normal tabular-nums leading-none tracking-tight text-ink">
                {events.length}
              </dd>
              <dd className="mt-1.5 text-xs text-muted">
                Synthesized from {totalArticles} reports
              </dd>
            </div>

            <div className="lg:border-l lg:border-line lg:pl-4">
              <dt className="text-xs text-muted">Monitored feeds</dt>
              <dd className="mt-0.5 font-serif text-xl font-normal tabular-nums leading-none tracking-tight text-ink">
                {activeSources}
              </dd>
              <dd className="mt-1.5 text-xs text-muted">
                Active defense OSINT sources
              </dd>
            </div>

            <div className="lg:border-l lg:border-line lg:pl-4">
              <dt className="text-xs text-muted">Lead theatres</dt>
              <dd className="mt-0.5 font-serif text-xl font-normal tabular-nums leading-none tracking-tight text-ink">
                {Object.keys(categoryCounts).length || 0}
              </dd>
              <dd className="mt-1.5 text-xs text-muted">
                Event categories represented
              </dd>
            </div>

            <div className="lg:border-l lg:border-line lg:pl-4">
              <dt className="text-xs text-muted">Pipeline readiness</dt>
              <dd className="mt-1.5">
                <Badge variant={isRunning ? "running" : "active"}>
                  {isRunning ? "Ingesting" : "Operational"}
                </Badge>
              </dd>
              <dd className="mt-1.5 text-xs text-muted">
                {isRunning
                  ? `Current phase: ${pipelineStatus.current_phase}`
                  : "Database in sync"}
              </dd>
            </div>
          </dl>
        </section>

        {error && (
          <div className="notice-danger flex items-start gap-2 p-3 text-sm">
            <AlertTriangleIcon size={15} className="mt-0.5 shrink-0" />
            <span>
              <span className="font-medium">Data retrieval error:</span>{" "}
              {error}
            </span>
          </div>
        )}

        <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_280px]">
          <section className="panel overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-subtle px-3.5 py-2.5">
              <div className="flex items-center gap-2">
                <h2 className="font-serif text-sm font-medium tracking-tight text-ink">
                  Recent intelligence events
                </h2>
                <span className="rounded bg-surface px-1.5 py-0.5 font-mono text-[0.6875rem] font-medium tabular-nums text-ink-soft">
                  {events.length}
                </span>
              </div>
              <button
                type="button"
                onClick={() => navigate("/events")}
                className="whitespace-nowrap rounded px-1.5 py-0.5 text-xs font-medium text-accent-strong transition-colors hover:bg-surface hover:text-accent"
              >
                Full feed archive
              </button>
            </div>

            {loading ? (
              <div className="divide-y divide-line">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="animate-pulse space-y-2.5 p-4">
                    <div className="h-3 w-1/4 rounded bg-subtle" />
                    <div className="h-3 w-full rounded bg-subtle" />
                    <div className="h-3 w-3/4 rounded bg-subtle" />
                  </div>
                ))}
              </div>
            ) : events.length === 0 ? (
              <div className="space-y-2.5 p-6">
                <div className="flex h-8 w-8 items-center justify-center rounded border border-line bg-subtle text-accent">
                  <LayersIcon size={15} />
                </div>
                <h3 className="font-serif text-sm font-medium tracking-tight text-ink">
                  No intelligence events clustered
                </h3>
                <p className="max-w-md text-sm leading-relaxed text-muted">
                  The database is either clean or awaiting the initial
                  ingestion pipeline run.
                </p>
                <div className="pt-1">
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => navigate("/pipeline")}
                  >
                    Open pipeline control
                  </Button>
                </div>
              </div>
            ) : (
              <div className="divide-y divide-line">
                {events.map((evt) => (
                  <button
                    key={evt.id}
                    type="button"
                    onClick={() => navigate(`/events/${evt.id}`)}
                    className="group block w-full p-3.5 text-left transition-colors hover:bg-subtle"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant={evt.category || "OTHER_MILITARY"}>
                          {evt.category || "OTHER_MILITARY"}
                        </Badge>
                        <span className="text-xs text-muted">
                          {evt.article_count || 1}{" "}
                          {evt.article_count === 1
                            ? "source report"
                            : "source reports"}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 whitespace-nowrap text-xs text-muted">
                        <CalendarIcon size={12} />
                        <span>
                          {formatDate(
                            evt.latest_article_at || evt.first_article_at
                          )}
                        </span>
                      </div>
                    </div>

                    <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-ink-soft">
                      {evt.summary || "No collective summary available."}
                    </p>

                    <div className="mt-2.5 flex items-center justify-between gap-3 border-t border-line pt-2 text-xs">
                      <span className="data-id">
                        REF {evt.id.slice(-6)}
                      </span>
                      <span className="whitespace-nowrap font-medium text-accent-strong transition-colors group-hover:text-accent">
                        Read intelligence report
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </section>

          <aside className="panel overflow-hidden lg:sticky lg:top-20">
            <div className="border-b border-line bg-subtle px-3.5 py-2.5">
              <h2 className="font-serif text-sm font-medium tracking-tight text-ink">
                Classification index
              </h2>
              <p className="mt-0.5 text-xs text-muted">
                Events in this view by category
              </p>
            </div>
            <div className="divide-y divide-line">
              {[
                { key: "ATTACK", label: "Direct action and attacks" },
                { key: "DRILL", label: "Military drills and exercises" },
                { key: "GEOPOLITICS", label: "Geopolitical alignments" },
                { key: "AGREEMENT", label: "Defense pacts and procurements" },
                { key: "PEACE_DEAL", label: "Ceasefire and negotiations" },
                { key: "OTHER_MILITARY", label: "General defense developments" },
              ].map((cat) => {
                const count = categoryCounts[cat.key] || 0;
                return (
                  <button
                    key={cat.key}
                    type="button"
                    onClick={() => navigate(`/events?category=${cat.key}`)}
                    className="flex min-h-9 w-full items-center justify-between gap-3 px-3.5 py-2 text-left text-[0.8125rem] text-ink-soft transition-colors hover:bg-subtle hover:text-ink"
                  >
                    <span>{cat.label}</span>
                    <span className="font-mono text-xs font-medium tabular-nums text-ink">
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>
          </aside>
        </div>
      </main>
    </div>
  );
}
