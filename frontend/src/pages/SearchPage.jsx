import React, { useEffect, useState } from "react";
import { apiClient } from "../api/client";
import Navbar, { navigate } from "../components/Navbar";
import Badge from "../components/ui/Badge";
import Button from "../components/ui/Button";
import {
  CalendarIcon,
  ChevronRightIcon,
  LayersIcon,
  SearchIcon,
} from "../components/ui/Icons";

export default function SearchPage() {
  const urlParams = new URLSearchParams(window.location.search);
  const initialQuery = urlParams.get("q") || "";

  const [query, setQuery] = useState(initialQuery);
  const [mode, setMode] = useState("semantic");
  const [results, setResults] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const performSearch = async (searchQuery, searchMode) => {
    if (!searchQuery.trim()) {
      setResults([]);
      setTotal(0);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const data = await apiClient.searchEvents(searchQuery.trim(), searchMode);
      setResults(data.items || []);
      setTotal(data.total || (data.items ? data.items.length : 0));
    } catch (err) {
      setError(err.message || "Search failed.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (initialQuery) {
      performSearch(initialQuery, mode);
    }
  }, []);

  const handleFormSubmit = (e) => {
    e.preventDefault();
    if (query.trim()) {
      window.history.replaceState(
        {},
        "",
        `/search?q=${encodeURIComponent(query.trim())}`
      );
      performSearch(query.trim(), mode);
    }
  };

  const handleModeToggle = (newMode) => {
    setMode(newMode);
    if (query.trim()) {
      performSearch(query.trim(), newMode);
    }
  };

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

  return (
    <div className="flex min-h-screen flex-col bg-canvas text-ink">
      <Navbar />

      <main className="mx-auto w-full max-w-5xl flex-1 space-y-4 px-4 py-5 sm:px-6 lg:px-8">
        <div className="space-y-2 border-b border-line pb-4">
          <h1 className="font-serif text-xl font-light leading-tight tracking-tight text-ink sm:text-2xl">
            Military OSINT search
          </h1>
          <p className="max-w-2xl text-sm leading-relaxed text-muted">
            Search across clustered military events using dense semantic vector
            embeddings or literal lexical matching.
          </p>
        </div>

        <section className="panel space-y-4 p-3.5 sm:p-4">
          <form onSubmit={handleFormSubmit} className="flex flex-col gap-2 sm:flex-row">
            <div className="relative flex-1">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted">
                <SearchIcon size={16} />
              </span>
              <input
                type="search"
                aria-label="Search intelligence events"
                placeholder="Weapons, armed forces, drills, strikes, or regional theatres..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="field-input pl-9"
              />
            </div>
            <Button type="submit" variant="primary" size="md">
              Search
            </Button>
          </form>

          <div className="flex flex-col gap-2 border-t border-line pt-4 sm:flex-row sm:items-center sm:justify-between">
            <span className="text-xs font-medium text-ink-soft">
              Search mode
            </span>
            <div
              role="group"
              aria-label="Search mode"
              className="inline-flex w-fit rounded border border-line bg-subtle p-0.5"
            >
              <button
                type="button"
                aria-pressed={mode === "semantic"}
                onClick={() => handleModeToggle("semantic")}
                className={`min-h-8 rounded px-3 py-1.5 text-xs font-medium transition-colors ${
                  mode === "semantic"
                    ? "bg-accent text-on-accent"
                    : "text-muted hover:text-ink"
                }`}
              >
                Semantic vector search
              </button>
              <button
                type="button"
                aria-pressed={mode === "keyword"}
                onClick={() => handleModeToggle("keyword")}
                className={`min-h-8 rounded px-3 py-1.5 text-xs font-medium transition-colors ${
                  mode === "keyword"
                    ? "bg-accent text-on-accent"
                    : "text-muted hover:text-ink"
                }`}
              >
                Keyword text search
              </button>
            </div>
          </div>
        </section>

        <div className="space-y-4">
          {loading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="panel h-28 animate-pulse space-y-2 p-4">
                  <div className="h-4 w-1/4 rounded bg-subtle" />
                  <div className="h-4 w-full rounded bg-subtle" />
                </div>
              ))}
            </div>
          ) : error ? (
            <div className="notice-danger p-4 text-sm">
              <span className="font-medium">Search query error:</span> {error}
            </div>
          ) : query.trim() && results.length === 0 ? (
            <div className="panel space-y-2 p-6 text-center">
              <div className="mx-auto flex h-8 w-8 items-center justify-center rounded bg-accent-soft text-accent">
                <SearchIcon size={20} />
              </div>
              <h3 className="font-serif text-sm font-medium tracking-tight text-ink">
                No matching intelligence events retrieved
              </h3>
              <p className="mx-auto max-w-md text-sm leading-relaxed text-muted">
                No events matched “{query}” in {mode} mode. Try broadening terms
                or switching search modes.
              </p>
            </div>
          ) : results.length === 0 ? (
            <div className="panel space-y-3 p-6 text-center">
              <div className="mx-auto flex h-8 w-8 items-center justify-center rounded bg-accent-soft text-accent">
                <LayersIcon size={20} />
              </div>
              <h3 className="font-serif text-sm font-medium tracking-tight text-ink">
                Start a query across the event index
              </h3>
              <p className="mx-auto max-w-md text-sm leading-relaxed text-muted">
                Enter a defence topic, actor, location, or system above to
                retrieve matching clustered events.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="text-xs font-medium text-muted">
                Retrieved {total} {total === 1 ? "result" : "results"} for “
                {query}” via {mode} retrieval
              </div>

              {results.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigate(`/events/${item.id}`)}
                  className="panel group block w-full space-y-2.5 p-3.5 text-left transition-colors hover:border-accent"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant={item.category || "OTHER_MILITARY"}>
                        {item.category || "OTHER_MILITARY"}
                      </Badge>
                      {item.relevance_score !== undefined && (
                        <span className="rounded border border-line bg-subtle px-2 py-0.5 text-xs font-medium tabular-nums text-accent-strong">
                          Relevance {Math.round(item.relevance_score * 100)}%
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 whitespace-nowrap text-xs text-muted">
                      <CalendarIcon size={13} />
                      <span>{formatDate(item.latest_article_at)}</span>
                    </div>
                  </div>

                  <p className="line-clamp-4 whitespace-pre-line font-serif text-sm leading-relaxed text-ink-soft">
                    {item.summary}
                  </p>

                  <div className="flex items-center justify-between gap-3 border-t border-line pt-2.5 text-xs">
                    <span className="data-id">ID #{item.id.slice(-6)}</span>
                    <span className="inline-flex items-center gap-1 whitespace-nowrap font-medium text-accent-strong transition-colors group-hover:text-accent">
                      <span>View intelligence dossier</span>
                      <ChevronRightIcon size={13} />
                    </span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
