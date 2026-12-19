import React, { useEffect, useRef, useState } from "react";
import { apiClient } from "../api/client";
import Navbar, { navigate } from "../components/Navbar";
import Badge from "../components/ui/Badge";
import Button from "../components/ui/Button";
import {
  ArrowRightIcon,
  AssistantIcon,
  ChevronRightIcon,
} from "../components/ui/Icons";

export default function AssistantPage() {
  const urlParams = new URLSearchParams(window.location.search);
  const promptParam = urlParams.get("prompt") || "";

  const [sessionId, setSessionId] = useState(() => {
    return localStorage.getItem("osint_assistant_session_id") || null;
  });
  const [messages, setMessages] = useState([]);
  const [inputMessage, setInputMessage] = useState(promptParam);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState(null);

  const messagesEndRef = useRef(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, sending]);

  // Load message history if session exists
  useEffect(() => {
    if (!sessionId) return;
    const loadHistory = async () => {
      try {
        const data = await apiClient.fetchSessionMessages(sessionId);
        setMessages(data.items || []);
      } catch (err) {
        console.error("Failed to load session history:", err);
      }
    };
    loadHistory();
  }, [sessionId]);

  const handleNewSession = () => {
    localStorage.removeItem("osint_assistant_session_id");
    setSessionId(null);
    setMessages([]);
    setError(null);
  };

  const handleSendMessage = async (textToSend) => {
    const text = (textToSend || inputMessage).trim();
    if (!text || sending) return;

    setInputMessage("");
    setSending(true);
    setError(null);

    // Optimistically add user query
    const userMsg = { role: "user", text };
    setMessages((prev) => [...prev, userMsg]);

    try {
      const response = await apiClient.sendChatMessage(text, sessionId);

      if (response.session_id) {
        setSessionId(response.session_id);
        localStorage.setItem("osint_assistant_session_id", response.session_id);
      }

      const assistantMsg = {
        role: "assistant",
        text: response.answer,
        citations: response.citations || [],
        answer_source: response.answer_source,
      };

      setMessages((prev) => [...prev, assistantMsg]);
    } catch (err) {
      setError(err.message || "Failed to retrieve intelligence response.");
    } finally {
      setSending(false);
    }
  };

  const sampleQueries = [
    "Summarize recent naval drills and maritime movements in the Baltic Sea.",
    "What events involve air strikes or missile attacks reported this week?",
    "Identify which defense agreements or procurements were signed recently.",
    "Were there any conflicting reports regarding troop casualties or strike locations?",
  ];

  const getSourceModelTag = (source) => {
    switch (source) {
      case "qwen_primary":
        return { label: "Synthesized via Mistral", variant: "qwen_primary" };
      case "openrouter_secondary":
        return {
          label: "Synthesized via OpenRouter",
          variant: "openrouter_secondary",
        };
      case "structured_fallback":
        return {
          label: "Deterministic Structured Fallback",
          variant: "structured_fallback",
        };
      case "no_match":
        return { label: "No Matching Evidence Found", variant: "default" };
      default:
        return { label: "Grounded Synthesis", variant: "default" };
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-canvas text-ink">
      <Navbar />

      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-4 px-4 py-5 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-4 border-b border-line pb-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-3xl space-y-2">
            <h1 className="font-serif text-xl font-light leading-tight tracking-tight text-ink sm:text-2xl">
              Intelligence research assistant
            </h1>
            <p className="text-sm leading-relaxed text-muted">
              Grounded, verifiable query engine interrogating the ingested
              military event index. Every response cites member events.
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <Button variant="outline" size="sm" onClick={handleNewSession}>
              <span>Start new inquiry</span>
            </Button>
          </div>
        </div>

        <div className="panel flex min-h-[440px] flex-1 flex-col overflow-hidden">
          <div className="flex-1 space-y-4 overflow-y-auto p-3.5 sm:p-4">
            {messages.length === 0 ? (
              <div className="mx-auto max-w-xl space-y-4 py-6 text-center">
                <div className="mx-auto flex h-8 w-8 items-center justify-center rounded bg-accent-soft text-accent">
                  <AssistantIcon size={20} />
                </div>
                <div className="space-y-1.5">
                  <h2 className="font-serif text-sm font-medium tracking-tight text-ink">
                    Analyst inquiry workspace
                  </h2>
                  <p className="text-sm leading-relaxed text-muted">
                    Submit analytical questions about events, armed forces,
                    weapons systems, or geopolitical tensions.
                  </p>
                </div>

                <div className="space-y-2.5 pt-2 text-left">
                  <span className="block text-center text-xs font-medium text-ink-soft">
                    Suggested analyst queries
                  </span>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {sampleQueries.map((q, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => handleSendMessage(q)}
                        className="rounded border border-line bg-subtle p-3 text-left text-xs leading-relaxed text-ink-soft transition-colors hover:border-accent hover:bg-accent-tint hover:text-ink"
                      >
                        “{q}”
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              messages.map((msg, idx) => {
                const isUser = msg.role === "user";
                const modelMeta = !isUser
                  ? getSourceModelTag(msg.answer_source)
                  : null;

                return (
                  <div
                    key={idx}
                    className={`space-y-1.5 ${
                      isUser ? "pl-6 sm:pl-16" : "pr-2 sm:pr-12"
                    }`}
                  >
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-medium text-ink-soft">
                        {isUser ? "Analyst query" : "Intelligence synthesis"}
                      </span>
                      {!isUser && modelMeta && (
                        <Badge variant={modelMeta.variant}>
                          {modelMeta.label}
                        </Badge>
                      )}
                    </div>

                    <div
                      className={`rounded p-4 text-sm leading-relaxed ${
                        isUser
                          ? "border border-accent bg-accent-soft font-medium text-ink"
                          : "space-y-3 border border-line bg-subtle font-serif text-ink"
                      }`}
                    >
                      <p className="whitespace-pre-wrap">{msg.text}</p>

                      {!isUser &&
                        msg.citations &&
                        msg.citations.length > 0 && (
                          <div className="space-y-2 border-t border-line pt-3 font-sans">
                            <span className="block text-xs font-medium text-muted">
                              Evidence attribution and citations
                            </span>
                            <div className="flex flex-wrap gap-2">
                              {msg.citations.map((citeId) => (
                                <button
                                  key={citeId}
                                  type="button"
                                  onClick={() =>
                                    navigate(`/events/${citeId}`)
                                  }
                                  className="inline-flex min-h-8 items-center gap-1 whitespace-nowrap rounded border border-line bg-surface px-2.5 py-1 text-xs font-medium text-accent-strong transition-colors hover:border-accent hover:bg-accent-tint"
                                >
                                  <span>Report #{citeId.slice(-6)}</span>
                                  <ChevronRightIcon size={12} />
                                </button>
                              ))}
                            </div>
                          </div>
                        )}
                    </div>
                  </div>
                );
              })
            )}

            {sending && (
              <div className="space-y-1.5 pr-8">
                <span className="text-xs font-medium text-muted">
                  Processing query
                </span>
                <div className="animate-pulse space-y-1 rounded border border-line bg-subtle p-3 text-sm text-muted">
                  <p>
                    Interrogating ChromaDB semantic vector index &
                    synthesizing collective event evidence…
                  </p>
                </div>
              </div>
            )}

            {error && (
              <div className="notice-danger p-3 text-sm">{error}</div>
            )}

            <div ref={messagesEndRef} />
          </div>

          <div className="border-t border-line bg-surface p-4">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSendMessage();
              }}
              className="flex items-center gap-2"
            >
              <input
                type="text"
                aria-label="Ask about monitored military events"
                placeholder="Ask about military events, entities, weapons, or theatres..."
                value={inputMessage}
                onChange={(e) => setInputMessage(e.target.value)}
                disabled={sending}
                className="field-input flex-1 disabled:opacity-50"
              />
              <Button
                type="submit"
                variant="primary"
                size="md"
                disabled={sending || !inputMessage.trim()}
              >
                <span>Query</span>
                <ArrowRightIcon size={14} />
              </Button>
            </form>
          </div>
        </div>
      </main>
    </div>
  );
}
