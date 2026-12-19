import React, { useEffect, useState } from "react";
import { apiClient } from "../api/client";
import Navbar, { navigate } from "../components/Navbar";
import Badge from "../components/ui/Badge";
import Button from "../components/ui/Button";
import {
  AlertTriangleIcon,
  CalendarIcon,
  FilterIcon,
  LayersIcon,
  SearchIcon,
} from "../components/ui/Icons";

export default function EventFeedPage() {
  const urlParams = new URLSearchParams(window.location.search);
  const initialCategory = urlParams.get("category") || "";

  const [events, setEvents] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [category, setCategory] = useState(initialCategory);
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [keyword, setKeyword] = useState("");

  const pageSize = 10;

  const loadEvents = async () => {
    setLoading(true);
    setError(null);
    try {
      const params = { page, page_size: pageSize };
      if (category) params.category = category;
      if (dateFrom) params.date_from = new Date(dateFrom).toISOString();
      if (dateTo) params.date_to = new Date(dateTo).toISOString();

      const data = await apiClient.fetchEvents(params);
      let items = data.items || [];

      if (keyword.trim()) {
        const lower = keyword.toLowerCase();
        items = items.filter(
          (it) =>
            (it.summary && it.summary.toLowerCase().includes(lower)) ||
            (it.category && it.category.toLowerCase().includes(lower))
        );
      }

      setEvents(items);
      setTotal(data.total || items.length);
    } catch (err) {
      setError(err.message || "Failed to load events.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadEvents();
  }, [page, category, dateFrom, dateTo]);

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

  const categories = [
    { value: "", label: "All classifications" },
    { value: "ATTACK", label: "Direct action and attacks" },
    { value: "DRILL", label: "Military drills and exercises" },
    { value: "GEOPOLITICS", label: "Geopolitical developments" },
    { value: "AGREEMENT", label: "Defense pacts and procurements" },
    { value: "PEACE_DEAL", label: "Ceasefire and negotiations" },
    { value: "OTHER_MILITARY", label: "General military activity" },
  ];

  const handleResetFilters = () => {
    setCategory("");
    setDateFrom("");
    setDateTo("");
    setKeyword("");
    setPage(1);
    window.history.replaceState({}, "", "/events");
  };

  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const hasFilters = Boolean(category || dateFrom || dateTo || keyword);

  return (
    <div className="flex min-h-screen flex-col bg-canvas text-ink">
      <Navbar />

      <main className="mx-auto w-full max-w-7xl flex-1 space-y-4 px-4 py-5 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-4 border-b border-line pb-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-2xl space-y-2">
            <h1 className="font-serif text-xl font-light leading-tight tracking-tight text-ink sm:text-2xl">
              Clustered intelligence events
            </h1>
            <p className="text-sm leading-relaxed text-ink-soft">
              Multi-source synthesized event briefs generated from open-source
              military articles.
            </p>
          </div>

          <div className="whitespace-nowrap border border-line bg-surface px-3 py-1.5 text-xs font-medium tabular-nums text-ink-soft">
            Showing {events.length} of {total} events
          </div>
        </div>

        <section className="panel p-3.5 sm:p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <FilterIcon size={16} className="text-accent" />
              <h2 className="font-serif text-sm font-medium tracking-tight text-ink">
                Filter ledger
              </h2>
            </div>
            {hasFilters && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="rounded px-2.5 py-1 text-xs font-medium text-accent-strong transition-colors hover:bg-accent-tint hover:text-accent"
              >
                Reset filters
              </button>
            )}
          </div>

          <div className="mt-3 grid grid-cols-1 items-end gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1.1fr)_minmax(0,0.75fr)_minmax(0,0.75fr)_auto]">
            <div className="space-y-1.5">
              <label htmlFor="feed-keyword" className="field-label">
                Keyword
              </label>
              <div className="relative">
                <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted">
                  <SearchIcon size={14} />
                </span>
                <input
                  id="feed-keyword"
                  type="search"
                  placeholder="Naval, drone, radar..."
                  value={keyword}
                  onChange={(e) => setKeyword(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") loadEvents();
                  }}
                  className="field-input pl-9"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="feed-category" className="field-label">
                Classification
              </label>
              <select
                id="feed-category"
                value={category}
                onChange={(e) => {
                  setCategory(e.target.value);
                  setPage(1);
                }}
                className="field-input"
              >
                {categories.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="feed-date-from" className="field-label">
                Date from
              </label>
              <input
                id="feed-date-from"
                type="date"
                value={dateFrom}
                onChange={(e) => {
                  setDateFrom(e.target.value);
                  setPage(1);
                }}
                className="field-input"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="feed-date-to" className="field-label">
                Date to
              </label>
              <input
                id="feed-date-to"
                type="date"
                value={dateTo}
                onChange={(e) => {
                  setDateTo(e.target.value);
                  setPage(1);
                }}
                className="field-input"
              />
            </div>

            <Button
              variant="primary"
              size="md"
              className="w-full lg:w-auto"
              onClick={loadEvents}
            >
              Apply criteria
            </Button>
          </div>
        </section>

        {error && (
          <div className="notice-danger flex items-start gap-2 p-4 text-sm">
            <AlertTriangleIcon size={16} className="mt-0.5 shrink-0" />
            <span>
              <span className="font-medium">Error:</span> {error}
            </span>
          </div>
        )}

        <div className="space-y-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-serif text-base font-medium tracking-tight text-ink">
              Event ledger
            </h2>
            <span className="text-xs text-muted">
              Page {page} of {totalPages}
            </span>
          </div>

          {loading ? (
            <div className="space-y-3">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="panel h-32 animate-pulse p-4">
                  <div className="h-4 w-1/4 rounded bg-subtle" />
                  <div className="mt-3 h-4 w-full rounded bg-subtle" />
                  <div className="mt-2 h-4 w-5/6 rounded bg-subtle" />
                </div>
              ))}
            </div>
          ) : events.length === 0 ? (
            <div className="panel space-y-3 p-6">
              <div className="flex h-10 w-10 items-center justify-center rounded border border-line bg-subtle text-accent">
                <LayersIcon size={18} />
              </div>
              <h3 className="font-serif text-sm font-medium tracking-tight text-ink">
                No intelligence events match these filters
              </h3>
              <p className="max-w-md text-sm leading-relaxed text-muted">
                Adjust the classification or date filters, or run the pipeline
                to ingest fresh open-source military reports.
              </p>
              <div className="flex flex-wrap gap-2 pt-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleResetFilters}
                >
                  Clear filters
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => navigate("/pipeline")}
                >
                  Pipeline control
                </Button>
              </div>
            </div>
          ) : (
            <div className="space-y-2.5">
              {events.map((evt) => (
                <button
                  key={evt.id}
                  type="button"
                  onClick={() => navigate(`/events/${evt.id}`)}
                  className="panel group block w-full overflow-hidden text-left transition-colors hover:border-accent"
                >
                  <div className="grid md:grid-cols-[148px_minmax(0,1fr)]">
                    <div className="space-y-2 border-b border-line bg-subtle p-3.5 md:border-b-0 md:border-r">
                      <Badge variant={evt.category || "OTHER_MILITARY"}>
                        {evt.category || "OTHER_MILITARY"}
                      </Badge>
                      <div className="data-id block">
                        REF {evt.id.slice(-6)}
                      </div>
                      <div className="flex items-center gap-1.5 text-xs text-muted">
                        <CalendarIcon size={13} />
                        <span>
                          {formatDate(
                            evt.latest_article_at || evt.first_article_at
                          )}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-col justify-between gap-3 p-3.5 sm:p-4">
                      <p className="line-clamp-3 text-sm leading-relaxed text-ink-soft">
                        {evt.summary ||
                          "No collective summary text available."}
                      </p>

                      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-2.5 text-xs">
                        <span className="text-muted">
                          {evt.article_count || 1}{" "}
                          {evt.article_count === 1
                            ? "source article"
                            : "source articles"}
                        </span>
                        <span className="font-medium text-accent-strong transition-colors group-hover:text-accent">
                          Inspect intelligence report
                        </span>
                      </div>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}

          {totalPages > 1 && (
            <div className="flex items-center justify-between gap-3 border-t border-line pt-4">
              <Button
                variant="outline"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Previous
              </Button>

              <span className="text-xs font-medium tabular-nums text-muted">
                Page {page} of {totalPages}
              </span>

              <Button
                variant="outline"
                size="sm"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => p + 1)}
              >
                Next
              </Button>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
