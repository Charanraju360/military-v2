import React, { useEffect, useRef, useState } from "react";
import { apiClient } from "../api/client";
import Navbar from "../components/Navbar";
import Badge from "../components/ui/Badge";
import Button from "../components/ui/Button";
import Modal from "../components/ui/Modal";
import {
  ChevronRightIcon,
  PipelineIcon,
  TrashIcon,
} from "../components/ui/Icons";

export default function PipelinePage() {
  const [status, setStatus] = useState(null);
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Confirmation Modals
  const [showRunConfirm, setShowRunConfirm] = useState(false);
  const [showCleanConfirm, setShowCleanConfirm] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);

  // Expanded log IDs in history
  const [expandedLogId, setExpandedLogId] = useState(null);

  const pollTimerRef = useRef(null);
  const wasRunningRef = useRef(false);

  const loadStatusAndLogs = async () => {
    try {
      const statusData = await apiClient.fetchPipelineStatus();
      setStatus(statusData);

      const logsData = await apiClient.fetchPipelineLogs();
      setLogs(logsData.items || []);
    } catch (err) {
      setError(err.message || "Failed to load pipeline diagnostic state.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadStatusAndLogs();

    pollTimerRef.current = setInterval(async () => {
      try {
        const s = await apiClient.fetchPipelineStatus();
        setStatus(s);
        if (wasRunningRef.current && !s.running) {
          const logsData = await apiClient.fetchPipelineLogs();
          setLogs(logsData.items || []);
        }
        wasRunningRef.current = !!s?.running;
      } catch (_) {}
    }, 2000);

    return () => {
      if (pollTimerRef.current) clearInterval(pollTimerRef.current);
    };
  }, []);

  const handleRunPipeline = async () => {
    setShowRunConfirm(false);
    setActionLoading(true);
    setError(null);
    try {
      await apiClient.runPipeline();
      await loadStatusAndLogs();
    } catch (err) {
      setError(err.message || "Failed to initiate pipeline execution.");
    } finally {
      setActionLoading(false);
    }
  };

  const handleCleanDatabase = async () => {
    setShowCleanConfirm(false);
    setActionLoading(true);
    setError(null);
    try {
      await apiClient.cleanDatabase();
      await loadStatusAndLogs();
    } catch (err) {
      setError(err.message || "Failed to wipe database collections.");
    } finally {
      setActionLoading(false);
    }
  };

  const isRunning = status?.running;

  const phaseNames = [
    {
      id: "clean_db",
      label: "Database wipe",
      desc: "Wipes volatile collections",
    },
    { id: "collect", label: "News ingestion", desc: "Fetches RSS/API feeds" },
    {
      id: "clean",
      label: "Text cleaning",
      desc: "HTML stripping & boilerplate",
    },
    {
      id: "filter",
      label: "Military topic filter",
      desc: "Enforces defense taxonomy",
    },
    {
      id: "embed",
      label: "Vector embedding",
      desc: "Batched dense embeddings",
    },
    {
      id: "cluster",
      label: "Hybrid clustering",
      desc: "Semantic/entity/time clustering",
    },
    {
      id: "summarize",
      label: "Event synthesis",
      desc: "Mistral multi-source summary",
    },
  ];

  return (
    <div className="flex min-h-screen flex-col bg-canvas text-ink">
      <Navbar />

      <main className="mx-auto w-full max-w-7xl flex-1 space-y-4 px-4 py-5 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-4 border-b border-line pb-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-3xl space-y-2">
            <h1 className="font-serif text-xl font-light leading-tight tracking-tight text-ink sm:text-2xl">
              Pipeline control and telemetry
            </h1>
            <p className="text-sm leading-relaxed text-muted">
              Manually trigger ingestion, manage database state, and monitor
              live execution telemetry across every processing stage.
            </p>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={isRunning || actionLoading}
              onClick={() => setShowCleanConfirm(true)}
            >
              <TrashIcon size={14} className="text-danger" />
              <span>Clean database</span>
            </Button>
            <Button
              variant="primary"
              size="sm"
              disabled={isRunning || actionLoading}
              onClick={() => setShowRunConfirm(true)}
            >
              <PipelineIcon size={14} />
              <span>Execute pipeline run</span>
            </Button>
          </div>
        </div>

        {error && (
          <div className="notice-danger space-y-1 p-4 text-sm">
            <span className="font-medium">Operational error:</span> {error}
          </div>
        )}

        <section className="panel space-y-4 p-3.5 sm:p-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
            <div className="flex flex-wrap items-center gap-2.5">
              {isRunning ? (
                <Badge variant="running">Running</Badge>
              ) : (
                <Badge variant="active">Ready</Badge>
              )}
              <h2 className="font-serif text-sm font-medium tracking-tight text-ink">
                {isRunning
                  ? `Executing run: ${status?.current_phase || "initializing"} stage`
                  : "Pipeline idle and ready for execution"}
              </h2>
            </div>

            {status?.current_run_id && (
              <span className="data-id">
                Active run: {status.current_run_id}
              </span>
            )}
          </div>

          {loading ? (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {[1, 2, 3, 4].map((i) => (
                <div
                  key={i}
                  className="h-32 animate-pulse rounded bg-subtle"
                />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7">
              {phaseNames.map((phase, index) => {
                const emittedPhases = status?.phases_so_far || [];
                const phaseData = emittedPhases.find(
                  (p) => p.phase === phase.id
                );
                const isCurrent =
                  status?.current_phase === phase.id && isRunning;
                const isDone = Boolean(
                  phaseData &&
                    (phaseData.status === "done" ||
                      phaseData.status === "done_with_errors")
                );
                const isFailed = Boolean(
                  phaseData && phaseData.status === "failed"
                );

                return (
                  <div
                    key={phase.id}
                    className={`space-y-2.5 rounded border p-3.5 text-xs transition-colors ${
                      isCurrent
                        ? "border-accent bg-accent-tint shadow-card"
                        : isFailed
                        ? "border-danger-line bg-danger-soft"
                        : isDone
                        ? "border-success-line bg-success-soft"
                        : "border-line bg-subtle"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="data-id">Step {index + 1}</span>
                      <span
                        className={`text-xs font-medium ${
                          isCurrent
                            ? "text-accent-strong"
                            : isFailed
                            ? "text-danger-ink"
                            : isDone
                            ? "text-success-ink"
                            : "text-muted"
                        }`}
                      >
                        {isCurrent
                          ? "Running"
                          : isDone
                          ? "Done"
                          : isFailed
                          ? "Failed"
                          : "Pending"}
                      </span>
                    </div>

                    <div className="space-y-0.5">
                      <p className="text-sm font-medium leading-tight text-ink">
                        {phase.label}
                      </p>
                      <p className="text-xs leading-snug text-muted">
                        {phase.desc}
                      </p>
                    </div>

                    {phaseData && (
                      <div className="space-y-0.5 border-t border-line pt-2 text-xs tabular-nums text-muted">
                        {phase.id === "clean_db" && <p>Stores wiped</p>}
                        {phase.id === "collect" && (
                          <p>
                            New {phaseData.new || 0} / dupes{" "}
                            {phaseData.skipped_dupes || 0}
                          </p>
                        )}
                        {phase.id === "clean" && (
                          <p>
                            Cleaned {phaseData.cleaned || 0} / rejected{" "}
                            {phaseData.rejected_short || 0}
                          </p>
                        )}
                        {phase.id === "filter" && (
                          <p>
                            On-topic {phaseData.filtered_ok || 0} / off-topic{" "}
                            {phaseData.rejected_offtopic || 0}
                          </p>
                        )}
                        {phase.id === "embed" && (
                          <p>
                            Embedded {phaseData.processed || 0} / errors{" "}
                            {phaseData.failed || 0}
                          </p>
                        )}
                        {phase.id === "cluster" && (
                          <p>
                            Events {phaseData.events_created || 0} / singleton{" "}
                            {phaseData.singleton_events || 0}
                          </p>
                        )}
                        {phase.id === "summarize" && (
                          <p>
                            Summarized {phaseData.summarized || 0} / fallback{" "}
                            {phaseData.fallback_used || 0}
                          </p>
                        )}

                        {phaseData.errors && phaseData.errors.length > 0 && (
                          <p className="font-medium text-danger">
                            {phaseData.errors.length}{" "}
                            {phaseData.errors.length === 1
                              ? "error"
                              : "errors"}
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section className="panel space-y-4 p-3.5 sm:p-4">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line pb-4">
            <div className="space-y-1">
              <h2 className="font-serif text-sm font-medium tracking-tight text-ink">
                Historical telemetry logs
              </h2>
              <p className="text-sm text-muted">
                Execution records persisted to the MongoDB pipeline_logs
                collection.
              </p>
            </div>
            <span className="rounded bg-subtle px-2.5 py-1 text-xs font-medium tabular-nums text-ink-soft">
              {logs.length} {logs.length === 1 ? "logged run" : "logged runs"}
            </span>
          </div>

          {loading ? (
            <div className="h-24 animate-pulse rounded bg-subtle" />
          ) : logs.length === 0 ? (
            <div className="py-6 text-center text-sm text-muted">
              No previous pipeline runs recorded.
            </div>
          ) : (
            <div className="space-y-3">
              {logs.map((log) => {
                const isExpanded = expandedLogId === log.run_id;
                const isSuccess = log.overall_status === "completed";
                const statusText = String(
                  log.overall_status || "unknown"
                ).replace(/_/g, " ");

                return (
                  <div
                    key={log.run_id}
                    className="space-y-3 rounded border border-line bg-subtle p-3"
                  >
                    <button
                      type="button"
                      aria-expanded={isExpanded}
                      onClick={() =>
                        setExpandedLogId(isExpanded ? null : log.run_id)
                      }
                      className="flex w-full flex-wrap items-center justify-between gap-2 rounded text-left"
                    >
                      <div className="flex flex-wrap items-center gap-3 text-xs">
                        <Badge
                          variant={isSuccess ? "high_trust" : "low_trust"}
                        >
                          <span className="capitalize">{statusText}</span>
                        </Badge>
                        <span className="font-medium text-ink">
                          Run #{log.run_id.slice(-8)}
                        </span>
                        <span className="text-muted">
                          Started:{" "}
                          {new Date(log.started_at).toLocaleString()}
                        </span>
                      </div>

                      <span className="inline-flex items-center gap-1 whitespace-nowrap text-xs font-medium text-accent-strong transition-colors hover:text-accent">
                        <span>
                          {isExpanded
                            ? "Hide phase diagnostics"
                            : "View phase diagnostics"}
                        </span>
                        <ChevronRightIcon
                          size={13}
                          className={`transition-transform ${
                            isExpanded ? "rotate-90" : ""
                          }`}
                        />
                      </span>
                    </button>

                    {isExpanded && (
                      <div className="space-y-2 border-t border-line pt-3">
                        <h3 className="text-xs font-medium text-ink-soft">
                          Phase breakdown trace
                        </h3>
                        <div className="max-h-60 space-y-1.5 overflow-y-auto rounded border border-line bg-canvas p-3 text-xs">
                          {log.phases && log.phases.length > 0 ? (
                            log.phases.map((p, idx) => (
                              <div
                                key={idx}
                                className="border-b border-line pb-1.5 text-ink-soft last:border-b-0"
                              >
                                <span className="data-id mr-1">
                                  [{p.phase}]
                                </span>
                                <span>status={p.status} </span>
                                <span className="break-all text-muted">
                                  {JSON.stringify(p)}
                                </span>
                              </div>
                            ))
                          ) : (
                            <span className="text-muted">
                              No detailed phase telemetry emitted for this run.
                            </span>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <Modal
          open={showRunConfirm}
          onClose={() => setShowRunConfirm(false)}
          title="Confirm pipeline ingestion run"
        >
          <div className="space-y-4 pt-1">
            <p className="text-sm leading-relaxed text-muted">
              Executing the pipeline wipes the database first (excluding
              configured intelligence sources), collects fresh articles from
              active feeds, applies the military topic filter, computes vector
              embeddings, clusters events, and generates collective summaries.
            </p>
            <div className="rounded border border-line bg-subtle p-3 text-sm text-muted">
              <span className="font-medium text-ink">Notice:</span> Existing
              articles, clustered events, and chat sessions will be refreshed.
              News source configurations remain permanently preserved.
            </div>
            <div className="flex justify-end gap-2 border-t border-line pt-4">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setShowRunConfirm(false)}
              >
                Cancel
              </Button>
              <Button variant="primary" size="sm" onClick={handleRunPipeline}>
                Proceed with run
              </Button>
            </div>
          </div>
        </Modal>

        <Modal
          open={showCleanConfirm}
          onClose={() => setShowCleanConfirm(false)}
          title="Confirm database wipe"
        >
          <div className="space-y-4 pt-1">
            <p className="text-sm leading-relaxed text-muted">
              Cleaning the database permanently purges all ingested articles,
              extracted entities, clustered events, vector stores, and
              assistant threads. Configured intelligence sources are preserved.
            </p>
            <div className="notice-danger p-3 text-sm">
              <span className="font-medium">Destructive action:</span>{" "}
              Clustered intelligence data cannot be recovered once purged.
            </div>
            <div className="flex justify-end gap-2 border-t border-line pt-4">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setShowCleanConfirm(false)}
              >
                Cancel
              </Button>
              <Button variant="danger" size="sm" onClick={handleCleanDatabase}>
                Confirm clean DB
              </Button>
            </div>
          </div>
        </Modal>
      </main>
    </div>
  );
}
