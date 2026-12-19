import React, { useEffect, useState } from "react";
import { apiClient } from "../api/client";
import Navbar, { navigate } from "../components/Navbar";
import Badge from "../components/ui/Badge";
import Button from "../components/ui/Button";
import Table from "../components/ui/Table";
import {
  AssistantIcon,
  ConflictIcon,
  ExternalLinkIcon,
} from "../components/ui/Icons";

export default function EventDetailPage() {
  const eventId = window.location.pathname
    .replace(/^\/events\/?/, "")
    .split("/")[0]
    .split("?")[0];

  const [event, setEvent] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!eventId) return;
    const loadDetail = async () => {
      setLoading(true);
      setError(null);
      try {
        const data = await apiClient.fetchEventDetail(eventId);
        setEvent(data);
      } catch (err) {
        setError(err.message || "Failed to load event intelligence report.");
      } finally {
        setLoading(false);
      }
    };
    loadDetail();
  }, [eventId]);

  const formatDate = (isoString) => {
    if (!isoString) return "N/A";
    try {
      return new Date(isoString).toLocaleString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
    } catch (_) {
      return isoString;
    }
  };

  const getSourceModelLabel = (source) => {
    switch (source) {
      case "qwen_primary":
        return "Synthesized via Mistral (Primary)";
      case "openrouter_secondary":
        return "Synthesized via OpenRouter (Secondary Fallback)";
      case "structured_fallback":
        return "Structured Extraction (Deterministic Fallback)";
      default:
        return "Multi-Source Extraction";
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-canvas text-ink">
      <Navbar />

      <main className="mx-auto w-full max-w-5xl flex-1 space-y-4 px-4 py-5 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => navigate("/events")}
            className="inline-flex min-h-8 items-center rounded px-2.5 py-1.5 text-xs font-medium text-muted transition-colors hover:bg-subtle hover:text-ink"
          >
            Back to event feed
          </button>

          <span className="data-id">EVENT ID: {eventId}</span>
        </div>

        {loading ? (
          <div className="panel animate-pulse space-y-4 p-4 sm:p-5">
            <div className="h-5 w-1/4 rounded bg-subtle" />
            <div className="h-8 w-3/4 rounded bg-subtle" />
            <div className="h-24 w-full rounded bg-subtle" />
          </div>
        ) : error ? (
          <div className="notice-danger space-y-2 p-4">
            <h1 className="font-serif text-base font-medium tracking-tight">
              Unable to load intelligence report
            </h1>
            <p className="text-sm">{error}</p>
            <div className="pt-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => navigate("/events")}
              >
                Back to events
              </Button>
            </div>
          </div>
        ) : !event ? (
          <div className="panel p-6 text-center text-sm text-muted">
            Intelligence event record not found.
          </div>
        ) : (
          <article className="space-y-4">
            <header className="panel space-y-4 p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant={event.category || "OTHER_MILITARY"}>
                    {event.category || "OTHER_MILITARY"}
                  </Badge>
                  <Badge
                    variant={event.summary_source || "structured_fallback"}
                  >
                    {getSourceModelLabel(event.summary_source)}
                  </Badge>
                </div>

                <Button
                  variant="primary"
                  size="sm"
                  onClick={() =>
                    navigate(
                      `/assistant?prompt=${encodeURIComponent(
                        `Explain and evaluate the claims regarding event #${event.id.slice(-6)}: ${event.summary ? event.summary.slice(0, 100) : ""}`
                      )}`
                    )
                  }
                >
                  <AssistantIcon size={14} />
                  <span>Investigate in Assistant</span>
                </Button>
              </div>

              <div className="space-y-3">
                <h1 className="font-serif text-xl font-normal leading-snug tracking-tight text-ink sm:text-2xl">
                  {event.summary && event.summary.length > 100
                    ? event.summary
                        .slice(0, 100)
                        .replace(/\s+[^\s]*$/, "") + "…"
                    : event.summary ||
                      `Intelligence Event #${event.id.slice(-6)}`}
                </h1>
                <div className="flex flex-col gap-1 text-xs text-muted sm:flex-row sm:flex-wrap sm:gap-x-6">
                  <span>
                    Reported window:{" "}
                    {formatDate(
                      event.first_article_at || event.latest_article_at
                    )}
                    {event.latest_article_at !== event.first_article_at &&
                      ` — ${formatDate(event.latest_article_at)}`}
                  </span>
                  <span>
                    Attribution:{" "}
                    {event.articles?.length || event.article_count || 1} source{" "}
                    {(event.articles?.length || event.article_count || 1) === 1
                      ? "article"
                      : "articles"}
                  </span>
                </div>
              </div>
            </header>

            <section className="panel space-y-3 p-3.5 sm:p-4">
              <h2 className="font-serif text-sm font-medium tracking-tight text-ink">
                Executive summary
              </h2>
              <div className="rounded bg-accent-tint p-3.5 sm:p-4">
                <p className="whitespace-pre-line font-serif text-sm leading-relaxed text-ink">
                  {event.summary || "No collective summary available."}
                </p>
              </div>
            </section>

            {event.claims && event.claims.length > 0 && (
              <section className="panel space-y-3 p-3.5 sm:p-4">
                <h2 className="font-serif text-sm font-medium tracking-tight text-ink">
                  Key claims and evidence trail
                </h2>
                <div className="space-y-2">
                  {event.claims.map((claim, idx) => (
                    <div
                      key={idx}
                      className="space-y-1 rounded bg-subtle p-3 text-sm"
                    >
                      <p className="font-medium leading-relaxed text-ink-soft">
                        {claim.text || claim}
                      </p>
                      {claim.article_ids && claim.article_ids.length > 0 && (
                        <p className="text-xs text-muted">
                          Attributed to {claim.article_ids.length} member{" "}
                          {claim.article_ids.length === 1
                            ? "report"
                            : "reports"}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            )}

            <section className="panel space-y-4 p-3.5 sm:p-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-line pb-3">
                <h2 className="font-serif text-sm font-medium tracking-tight text-ink">
                  Chronological event timeline
                </h2>
                <span className="text-xs text-muted">
                  Ordered by incident report time
                </span>
              </div>

              {event.timeline && event.timeline.length > 0 ? (
                <ol className="ml-2 space-y-4 border-l border-line py-1 pl-5">
                  {event.timeline.map((item, idx) => (
                    <li key={idx} className="relative space-y-1">
                      <span
                        aria-hidden="true"
                        className="absolute -left-[25px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-surface bg-accent"
                      />
                      <div className="text-xs font-medium tabular-nums text-muted">
                        {formatDate(item.date || item.timestamp || item.time)}
                      </div>
                      <p className="text-sm leading-relaxed text-ink-soft">
                        {item.description || item.text}
                      </p>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="py-2 text-sm leading-relaxed text-muted">
                  No chronological breakdown recorded for this event. Reporting
                  timeframe spans{" "}
                  {formatDate(
                    event.first_article_at || event.latest_article_at
                  )}
                  .
                </p>
              )}
            </section>

            {event.conflicts && event.conflicts.length > 0 && (
              <section className="panel space-y-4 p-3.5 sm:p-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-line pb-3">
                  <h2 className="font-serif text-sm font-medium tracking-tight text-ink">
                    Cross-source analysis and conflict evaluation
                  </h2>
                  <span className="text-xs text-muted">
                    Comparative verification
                  </span>
                </div>

                <div className="space-y-3">
                  {event.conflicts.map((conf, idx) => (
                    <div
                      key={idx}
                      className="notice-warning space-y-2 p-3.5 text-sm"
                    >
                      <div className="flex items-center gap-1.5 text-xs font-medium">
                        <ConflictIcon size={14} />
                        <span>Source discrepancy identified</span>
                      </div>
                      <p className="leading-relaxed">
                        {conf.text ||
                          conf.description ||
                          JSON.stringify(conf)}
                      </p>
                      {conf.status && (
                        <span className="inline-block rounded border border-warning-line bg-surface px-2 py-0.5 text-xs font-medium text-warning-ink">
                          Status: {conf.status}
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            )}

            {event.entities && event.entities.length > 0 && (
              <section className="panel space-y-3 p-3.5 sm:p-4">
                <h2 className="font-serif text-sm font-medium tracking-tight text-ink">
                  Extracted military and political entities (
                  {event.entities.length})
                </h2>
                <div className="flex flex-wrap gap-2">
                  {event.entities.map((ent, idx) => (
                    <span
                      key={idx}
                      className="inline-flex items-center gap-1.5 rounded border border-line bg-subtle px-2.5 py-1 text-sm text-ink"
                    >
                      <span className="text-xs font-medium text-accent-strong">
                        {ent.type}
                      </span>
                      <span className="font-medium">{ent.text}</span>
                    </span>
                  ))}
                </div>
              </section>
            )}

            <section className="space-y-3">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="font-serif text-sm font-medium tracking-tight text-ink">
                  Member ingested articles ({event.articles?.length || 0})
                </h2>
                <span className="text-xs text-muted">Verified sources</span>
              </div>

              <Table>
                <thead>
                  <tr className="border-b border-line bg-subtle text-xs text-ink-soft">
                    <th scope="col" className="p-2.5 font-medium">
                      Report title
                    </th>
                    <th scope="col" className="p-2.5 font-medium">
                      Source provider
                    </th>
                    <th scope="col" className="p-2.5 font-medium">
                      Publication date
                    </th>
                    <th scope="col" className="p-2.5 text-right font-medium">
                      External link
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {event.articles && event.articles.length > 0 ? (
                    event.articles.map((art) => (
                      <tr
                        key={art.id}
                        className="transition-colors hover:bg-subtle"
                      >
                        <td className="max-w-sm p-2.5 font-medium text-ink">
                          {art.title}
                        </td>
                        <td className="p-2.5 text-xs text-muted">
                          {art.source || "OSINT Feed"}
                        </td>
                        <td className="whitespace-nowrap p-2.5 text-xs text-muted">
                          {formatDate(art.published_at)}
                        </td>
                        <td className="p-2.5 text-right">
                          <a
                            href={art.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex min-h-8 items-center gap-1 whitespace-nowrap rounded px-2 py-1 text-xs font-medium text-accent-strong transition-colors hover:bg-subtle hover:text-accent"
                          >
                            <span>Inspect</span>
                            <ExternalLinkIcon size={13} />
                          </a>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td
                        colSpan={4}
                        className="p-6 text-center text-sm text-muted"
                      >
                        No articles attached to this event record.
                      </td>
                    </tr>
                  )}
                </tbody>
              </Table>
            </section>
          </article>
        )}
      </main>
    </div>
  );
}
