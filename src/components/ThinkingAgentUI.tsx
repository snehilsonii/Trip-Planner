"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  CheckCircle2,
  Code2,
  Compass,
  Hotel,
  Loader2,
  Plane,
  RefreshCw,
  Send,
  Sparkles,
  Terminal,
  Utensils,
} from "lucide-react";
import Timeline from "@/components/Timeline";
import type { IDay } from "@/types/itinerary";

export interface TripPlanPayload {
  origin: string;
  destination: string;
  startDate: string;
  endDate: string;
  budget: number;
  currency: string;
  preferences: string;
}

interface ThinkingAgentUIProps {
  request: TripPlanPayload | null;
  runKey: number;
  onReset?: () => void;
}

interface LogEntry {
  time: string;
  node: string;
  message: string;
  kind?: "info" | "success" | "error";
}

type AgentStatus = "idle" | "running" | "done";

const TRACKED_AGENTS = [
  { key: "flightAgent", label: "Flights", Icon: Plane },
  { key: "hotelAgent", label: "Hotels", Icon: Hotel },
  { key: "restaurantAgent", label: "Dining", Icon: Utensils },
  { key: "attractionAgent", label: "Attractions", Icon: Compass },
  { key: "draftAgent", label: "Draft AI", Icon: Sparkles },
] as const;

export default function ThinkingAgentUI({
  request,
  runKey,
  onReset,
}: ThinkingAgentUIProps) {
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [threadId, setThreadId] = useState<string>("");
  const [draft, setDraft] = useState<string>("");
  const [feedback, setFeedback] = useState<string>("");
  const [isStreaming, setIsStreaming] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [savedTripId, setSavedTripId] = useState<string>("");
  const [errorMessage, setErrorMessage] = useState<string>("");
  const [showRawJson, setShowRawJson] = useState<boolean>(false);
  const [agentStatuses, setAgentStatuses] = useState<Record<string, AgentStatus>>({
    flightAgent: "idle",
    hotelAgent: "idle",
    restaurantAgent: "idle",
    attractionAgent: "idle",
    draftAgent: "idle",
  });

  const logsEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    logsEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [logs]);

  const appendLog = (
    node: string,
    message: string,
    kind: "info" | "success" | "error" = "info"
  ) => {
    setLogs((prev) => [
      ...prev,
      {
        time: new Date().toLocaleTimeString(),
        node,
        message,
        kind,
      },
    ]);
  };

  async function consumeSSEStream(response: Response) {
    if (!response.body) {
      throw new Error("Streaming response body is unavailable.");
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";

    const handleEventBlock = (block: string) => {
      const lines = block.split("\n");
      let eventName = "message";
      const dataLines: string[] = [];

      for (const line of lines) {
        if (line.startsWith("event:")) {
          eventName = line.slice(6).trim();
        } else if (line.startsWith("data:")) {
          dataLines.push(line.slice(5).trim());
        }
      }

      if (dataLines.length === 0) return;
      const rawData = dataLines.join("\n");
      let parsed: any = rawData;
      try {
        parsed = JSON.parse(rawData);
      } catch {
        // keep string fallback
      }

      if (eventName === "threadId" && parsed?.threadId) {
        setThreadId(parsed.threadId);
        appendLog("thread", `Session ID: ${parsed.threadId}`);
      } else if (eventName === "progress") {
        const node = parsed?.node as string;
        if (node === "supervisorAgent") {
          setAgentStatuses((prev) => ({
            ...prev,
            flightAgent: prev.flightAgent === "done" ? "done" : "running",
            hotelAgent: prev.hotelAgent === "done" ? "done" : "running",
            restaurantAgent: prev.restaurantAgent === "done" ? "done" : "running",
            attractionAgent: prev.attractionAgent === "done" ? "done" : "running",
          }));
        } else if (node === "humanReview") {
          setAgentStatuses((prev) => ({ ...prev, draftAgent: "done" }));
          appendLog(
            "humanReview",
            "Graph paused for your review. Approve or request changes below.",
            "success"
          );
        } else if (node) {
          setAgentStatuses((prev) => ({ ...prev, [node]: "done" }));
        }
      } else if (eventName === "log") {
        appendLog(parsed?.node ?? "agent", parsed?.message ?? String(parsed));
      } else if (eventName === "draft") {
        const nextDraft = parsed?.draft ?? "";
        setDraft(nextDraft);
        setAgentStatuses((prev) => ({ ...prev, draftAgent: "done" }));
        appendLog("draftAgent", "Draft itinerary is ready for inspection.", "success");
      } else if (eventName === "error") {
        const errText = parsed?.message ?? "Agent execution failed.";
        setErrorMessage(errText);
        appendLog("error", errText, "error");
      }
    };

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });

      const chunks = buffer.split("\n\n");
      buffer = chunks.pop() ?? "";
      for (const chunk of chunks) {
        if (chunk.trim()) handleEventBlock(chunk);
      }
    }

    if (buffer.trim()) {
      handleEventBlock(buffer);
    }
  }

  useEffect(() => {
    if (!request || runKey === 0) return;

    const controller = new AbortController();

    async function runInitialPlan() {
      setLogs([]);
      setDraft("");
      setFeedback("");
      setSavedTripId("");
      setErrorMessage("");
      setThreadId("");
      setIsStreaming(true);
      setAgentStatuses({
        flightAgent: "running",
        hotelAgent: "running",
        restaurantAgent: "running",
        attractionAgent: "running",
        draftAgent: "idle",
      });

      try {
        const res = await fetch("/api/plan-trip", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(request),
          signal: controller.signal,
        });

        if (!res.ok) {
          const errJson = await res.json().catch(() => ({}));
          throw new Error(errJson.error || `Request failed (${res.status})`);
        }

        await consumeSSEStream(res);
      } catch (err) {
        if ((err as Error).name !== "AbortError") {
          const msg = err instanceof Error ? err.message : String(err);
          setErrorMessage(msg);
          appendLog("error", msg, "error");
        }
      } finally {
        setIsStreaming(false);
      }
    }

    runInitialPlan();
    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [runKey]);

  const parsedDays = useMemo<IDay[] | null>(() => {
    if (!draft) return null;
    try {
      const parsed = JSON.parse(draft);
      return Array.isArray(parsed) ? (parsed as IDay[]) : null;
    } catch {
      return null;
    }
  }, [draft]);

  const handleResume = async (approved: boolean) => {
    if (!threadId) return;
    if (!approved && !feedback.trim()) {
      setErrorMessage("Please describe what you would like to change.");
      return;
    }

    setErrorMessage("");
    setIsSubmitting(true);

    try {
      if (!approved) {
        setAgentStatuses((prev) => ({ ...prev, draftAgent: "running" }));
        setIsStreaming(true);
      }

      const res = await fetch("/api/plan-trip/resume", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          threadId,
          approved,
          feedback: approved ? "" : feedback.trim(),
          draft,
        }),
      });

      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        throw new Error(errJson.error || "Failed to resume trip workflow.");
      }

      if (approved) {
        const result = await res.json();
        setSavedTripId(result.tripId);
        appendLog(
          "saved",
          "Trip finalized and saved to your SQLite dashboard!",
          "success"
        );
        return;
      }

      setFeedback("");
      await consumeSSEStream(res);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setErrorMessage(msg);
      appendLog("error", msg, "error");
    } finally {
      setIsSubmitting(false);
      setIsStreaming(false);
    }
  };

  if (!request || runKey === 0) {
    return null;
  }

  return (
    <section className="terminal-shell animate-fade-in-up" aria-live="polite">
      <div className="terminal-header">
        <div className="flex items-center gap-3">
          <div className="terminal-dots">
            <span className="terminal-dot" style={{ background: "#f43f5e" }} />
            <span className="terminal-dot" style={{ background: "#fbbf24" }} />
            <span className="terminal-dot" style={{ background: "#00c4b0" }} />
          </div>
          <span
            className="flex items-center gap-2"
            style={{
              fontSize: "var(--text-sm)",
              fontWeight: 600,
              color: "var(--color-text-primary)",
            }}
          >
            <Terminal size={15} color="var(--color-teal-400)" />
            LangGraph Agent Console
          </span>
        </div>

        <div className="flex items-center gap-2">
          {isStreaming ? (
            <span className="badge badge-purple">
              <Loader2 size={12} className="spinner" style={{ border: "none" }} />
              Agents Researching
            </span>
          ) : savedTripId ? (
            <span className="badge badge-teal">Finalized</span>
          ) : draft ? (
            <span className="badge badge-amber">Awaiting Review</span>
          ) : null}
        </div>
      </div>

      {/* Parallel Agent Status Row */}
      <div className="agent-grid">
        {TRACKED_AGENTS.map(({ key, label, Icon }) => {
          const status = agentStatuses[key] ?? "idle";
          return (
            <div
              key={key}
              className={`agent-pill ${
                status === "running"
                  ? "agent-pill-running"
                  : status === "done"
                    ? "agent-pill-done"
                    : ""
              }`}
            >
              <Icon size={14} />
              <span>{label}</span>
              <span style={{ marginLeft: "auto", fontSize: "10px" }}>
                {status === "running"
                  ? "..."
                  : status === "done"
                    ? "OK"
                    : "WAIT"}
              </span>
            </div>
          );
        })}
      </div>

      {/* Live SSE Log Feed */}
      <div className="terminal-logs">
        {logs.map((entry, idx) => (
          <div key={idx} className="log-line">
            <span className="log-time">[{entry.time}]</span>
            <span
              style={{
                color:
                  entry.kind === "error"
                    ? "var(--color-rose-400)"
                    : entry.kind === "success"
                      ? "var(--color-teal-300)"
                      : "var(--color-purple-300)",
                fontWeight: 600,
                minWidth: 105,
              }}
            >
              {entry.node}
            </span>
            <span style={{ color: "var(--color-text-primary)" }}>
              {entry.message}
            </span>
          </div>
        ))}
        <div ref={logsEndRef} />
      </div>

      {errorMessage && (
        <div
          style={{
            margin: "0 var(--space-5) var(--space-4)",
            padding: "var(--space-3) var(--space-4)",
            borderRadius: "var(--radius-md)",
            background: "rgba(244, 63, 94, 0.14)",
            border: "1px solid rgba(244, 63, 94, 0.35)",
            color: "var(--color-rose-300)",
            display: "flex",
            alignItems: "center",
            gap: "var(--space-2)",
            fontSize: "var(--text-sm)",
          }}
        >
          <AlertCircle size={16} />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Human-In-The-Loop Draft Summary & Review */}
      {draft && (
        <div className="draft-review-panel">
          <div
            className="flex items-center justify-between gap-4"
            style={{ flexWrap: "wrap", marginBottom: "var(--space-4)" }}
          >
            <div>
              <span className="badge badge-teal">Draft Summary</span>
              <h3
                style={{
                  fontSize: "var(--text-2xl)",
                  marginTop: "var(--space-2)",
                }}
              >
                {request.origin} → {request.destination}
              </h3>
              <p style={{ fontSize: "var(--text-sm)" }}>
                {request.startDate} to {request.endDate} · Budget:{" "}
                {request.budget} {request.currency}
              </p>
            </div>

            <button
              type="button"
              onClick={() => setShowRawJson((prev) => !prev)}
              className="btn btn-secondary btn-sm"
            >
              <Code2 size={14} />
              {showRawJson ? "Show Timeline Preview" : "Inspect Raw JSON"}
            </button>
          </div>

          {showRawJson || !parsedDays ? (
            <pre
              style={{
                background: "var(--color-bg-base)",
                border: "1px solid var(--color-border)",
                borderRadius: "var(--radius-md)",
                padding: "var(--space-4)",
                overflowX: "auto",
                maxHeight: 360,
                fontSize: "var(--text-xs)",
                color: "var(--color-teal-200)",
                marginBottom: "var(--space-5)",
              }}
            >
              {draft}
            </pre>
          ) : (
            <div style={{ marginBottom: "var(--space-6)" }}>
              <Timeline itinerary={parsedDays} currency={request.currency} />
            </div>
          )}

          {savedTripId ? (
            <div
              className="card-glass"
              style={{
                borderColor: "var(--color-border-teal)",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                flexWrap: "wrap",
                gap: "var(--space-4)",
              }}
            >
              <div className="flex items-center gap-3">
                <CheckCircle2 size={24} color="var(--color-teal-400)" />
                <div>
                  <h4 style={{ fontSize: "var(--text-lg)" }}>
                    Itinerary Saved to Dashboard
                  </h4>
                  <p style={{ fontSize: "var(--text-sm)" }}>
                    Your trip has been marked FINALIZED in Prisma SQLite.
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                {onReset && (
                  <button
                    type="button"
                    onClick={onReset}
                    className="btn btn-secondary"
                  >
                    Plan Another Trip
                  </button>
                )}
                <Link href="/dashboard" className="btn btn-primary">
                  Open My Trips →
                </Link>
              </div>
            </div>
          ) : (
            <div className="form-group">
              <label className="form-label" htmlFor="hitl-feedback">
                Human-in-the-Loop Feedback (request revisions or approve to save)
              </label>
              <textarea
                id="hitl-feedback"
                rows={3}
                placeholder="Ask for adjustments (e.g., swap Day 2 dinner for a rooftop vegetarian spot, or reduce hotel budget)..."
                value={feedback}
                onChange={(e) => setFeedback(e.target.value)}
                disabled={isSubmitting || isStreaming}
              />
              <div
                className="flex items-center justify-between gap-3"
                style={{ flexWrap: "wrap", marginTop: "var(--space-2)" }}
              >
                {onReset ? (
                  <button
                    type="button"
                    onClick={onReset}
                    className="btn btn-ghost btn-sm"
                    disabled={isSubmitting || isStreaming}
                  >
                    <RefreshCw size={14} />
                    Start Over
                  </button>
                ) : (
                  <span />
                )}

                <div className="flex items-center gap-3" style={{ flexWrap: "wrap" }}>
                  <button
                    type="button"
                    disabled={isSubmitting || isStreaming || !feedback.trim()}
                    onClick={() => handleResume(false)}
                    className="btn btn-secondary"
                  >
                    <Send size={15} />
                    Request Revision
                  </button>
                  <button
                    type="button"
                    disabled={isSubmitting || isStreaming}
                    onClick={() => handleResume(true)}
                    className="btn btn-primary"
                  >
                    <CheckCircle2 size={16} />
                    Approve &amp; Save Trip
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
