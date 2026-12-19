import React, { useEffect, useState } from "react";
import { apiClient } from "../api/client";
import Navbar from "../components/Navbar";
import Badge from "../components/ui/Badge";
import Button from "../components/ui/Button";
import Modal from "../components/ui/Modal";
import Table from "../components/ui/Table";
import {
  PlusIcon,
  RefreshIcon,
  ShieldIcon,
} from "../components/ui/Icons";

export default function SourcesPage() {
  const [sources, setSources] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Add Source Modal state
  const [showAddModal, setShowAddModal] = useState(false);
  const [formData, setFormData] = useState({
    name: "",
    type: "rss",
    url: "",
  });
  const [submitting, setSubmitting] = useState(false);
  const [modalError, setModalError] = useState(null);

  const loadSources = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await apiClient.fetchSources();
      // Filter out BlackBox test / dummy sources as requested
      const filtered = (data || []).filter((s) => {
        const name = (s.name || "").toLowerCase();
        return !name.includes("blackbox");
      });
      setSources(filtered);
    } catch (err) {
      setError(err.message || "Failed to load intelligence sources.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSources();
  }, []);

  const handleAddSubmit = async (e) => {
    e.preventDefault();
    if (!formData.name.trim() || !formData.url.trim()) return;

    setSubmitting(true);
    setModalError(null);
    try {
      await apiClient.createSource({
        name: formData.name.trim(),
        type: formData.type,
        url: formData.url.trim(),
        trust_rating: 50,
      });

      setShowAddModal(false);
      setFormData({ name: "", type: "rss", url: "" });
      loadSources();
    } catch (err) {
      setModalError(err.message || "Failed to register intelligence source.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDisableSource = async (sourceId) => {
    try {
      await apiClient.disableSource(sourceId);
      loadSources();
    } catch (err) {
      alert(`Error updating source status: ${err.message}`);
    }
  };

  const activeCount = sources.filter((s) => s.active !== false).length;

  return (
    <div className="flex min-h-screen flex-col bg-canvas text-ink">
      <Navbar />

      <main className="mx-auto w-full max-w-7xl flex-1 space-y-4 px-4 py-5 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-4 border-b border-line pb-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-3xl space-y-2">
            <h1 className="font-serif text-xl font-light leading-tight tracking-tight text-ink sm:text-2xl">
              Monitored intelligence sources
            </h1>
            <p className="text-sm leading-relaxed text-muted">
              Configure the open-source military news wires, RSS feeds, and
              defense portals ingested by the pipeline.
            </p>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={loadSources}
              disabled={loading}
            >
              <RefreshIcon
                size={14}
                className={loading ? "animate-spin" : ""}
              />
              <span>Refresh</span>
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={() => setShowAddModal(true)}
            >
              <PlusIcon size={14} />
              <span>Add source</span>
            </Button>
          </div>
        </div>

        <div className="notice-accent flex items-start gap-2.5 p-3 text-xs">
          <ShieldIcon size={16} className="mt-0.5 shrink-0" />
          <div className="leading-relaxed">
            <span className="font-medium">
              Persistent source configuration:
            </span>{" "}
            Sources are preserved across pipeline executions and database wipes.
            While articles, events, and vector indexes refresh on every run,
            configured sources remain active.
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-serif text-sm font-medium tracking-tight text-ink">
            Source registry
          </h2>
          <span className="rounded bg-subtle px-2.5 py-1 text-xs font-medium tabular-nums text-ink-soft">
            {activeCount} active of {sources.length} configured
          </span>
        </div>

        {loading ? (
          <div className="panel h-32 animate-pulse p-4" />
        ) : error ? (
          <div className="notice-danger p-4 text-sm">
            <span className="font-medium">Error:</span> {error}
          </div>
        ) : sources.length === 0 ? (
          <div className="panel space-y-2 p-6 text-center">
            <h3 className="font-serif text-sm font-medium tracking-tight text-ink">
              No intelligence sources configured
            </h3>
            <p className="mx-auto max-w-md text-sm leading-relaxed text-muted">
              Use the “Add source” button to register an RSS or news feed for
              ingestion.
            </p>
          </div>
        ) : (
          <Table>
            <thead>
              <tr className="border-b border-line bg-subtle text-xs text-ink-soft">
                <th scope="col" className="p-2.5 font-medium">
                  Source name
                </th>
                <th scope="col" className="p-2.5 font-medium">
                  Protocol type
                </th>
                <th scope="col" className="p-2.5 font-medium">
                  Feed endpoint URL
                </th>
                <th scope="col" className="p-2.5 font-medium">
                  Ingestion status
                </th>
                <th scope="col" className="p-2.5 text-right font-medium">
                  Action
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {sources.map((src) => (
                <tr key={src.id} className="transition-colors hover:bg-subtle">
                  <td className="p-2.5 font-medium text-ink">{src.name}</td>
                  <td className="p-3">
                    <span className="data-id inline-block rounded border border-line bg-subtle px-2 py-0.5">
                      {src.type}
                    </span>
                  </td>
                  <td className="max-w-sm truncate p-3 text-xs text-muted">
                    {src.url}
                  </td>
                  <td className="p-3">
                    {src.active !== false ? (
                      <Badge variant="active">Active</Badge>
                    ) : (
                      <Badge variant="inactive">Disabled</Badge>
                    )}
                  </td>
                  <td className="p-2.5 text-right">
                    {src.active !== false && (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-danger hover:bg-danger-soft"
                        onClick={() => handleDisableSource(src.id)}
                      >
                        Deactivate
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}

        <Modal
          open={showAddModal}
          onClose={() => setShowAddModal(false)}
          title="Register defense intelligence source"
        >
          <form onSubmit={handleAddSubmit} className="space-y-4 pt-1">
            {modalError && (
              <div className="notice-danger p-3 text-sm">{modalError}</div>
            )}

            <div className="space-y-1.5">
              <label htmlFor="source-name" className="field-label">
                Source provider name
              </label>
              <input
                id="source-name"
                type="text"
                required
                placeholder="e.g. Reuters Defense News, Defense News"
                value={formData.name}
                onChange={(e) =>
                  setFormData({ ...formData, name: e.target.value })
                }
                className="field-input"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="source-type" className="field-label">
                Protocol type
              </label>
              <select
                id="source-type"
                value={formData.type}
                onChange={(e) =>
                  setFormData({ ...formData, type: e.target.value })
                }
                className="field-input"
              >
                <option value="rss">RSS / Atom Feed</option>
                <option value="api">REST API</option>
                <option value="scrape">HTML Web Scraper</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="source-url" className="field-label">
                Target feed URL
              </label>
              <input
                id="source-url"
                type="url"
                required
                placeholder="https://feeds.example.com/defense/rss.xml"
                value={formData.url}
                onChange={(e) =>
                  setFormData({ ...formData, url: e.target.value })
                }
                className="field-input"
              />
            </div>

            <div className="flex justify-end gap-2 border-t border-line pt-4">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setShowAddModal(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="primary"
                size="sm"
                disabled={submitting}
              >
                {submitting ? "Registering…" : "Register source"}
              </Button>
            </div>
          </form>
        </Modal>
      </main>
    </div>
  );
}
