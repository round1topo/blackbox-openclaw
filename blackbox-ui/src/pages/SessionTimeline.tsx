import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { fetchSessions, fetchSessionDetail } from "../api/client.js";
import { LoadingState, ErrorState } from "../components/LoadingState.js";
import type { SessionRow, EventRow } from "../types/api.js";

// ---- helpers ----------------------------------------------------------------

function fmtTs(ms: number): string {
  return new Date(ms).toLocaleString();
}

function fmtDuration(ms: number | null): string {
  if (ms == null) return "—";
  if (ms < 1000) return `${ms}ms`;
  return `${(ms / 1000).toFixed(1)}s`;
}

function statusColor(status: string | null): string {
  if (status === "ok") return "#34d399";
  if (status === "error") return "#f87171";
  if (status === "aborted") return "#fbbf24";
  return "#71717a";
}

// ---- Session list row -------------------------------------------------------

function SessionListRow({
  session,
  isSelected,
  onClick,
}: {
  session: SessionRow;
  isSelected: boolean;
  onClick: () => void;
}) {
  return (
    <tr
      onClick={onClick}
      style={{
        cursor: "pointer",
        background: isSelected
          ? "#27272a"
          : session.final_status === "error"
            ? "#1e0a0a"
            : "transparent",
        borderBottom: "1px solid #27272a",
      }}
    >
      <td style={{ padding: "10px 12px", fontFamily: "monospace", fontSize: 12, color: "#a1a1aa" }}>
        {session.session_id.slice(0, 8)}…
      </td>
      <td style={{ padding: "10px 12px", fontSize: 12, color: "#71717a" }}>{session.agent_id}</td>
      <td style={{ padding: "10px 12px", fontSize: 13 }}>{fmtTs(session.started_at)}</td>
      <td style={{ padding: "10px 12px", fontSize: 13, color: "#a1a1aa" }}>
        {fmtDuration(session.duration_ms)}
      </td>
      <td style={{ padding: "10px 12px", fontSize: 13 }}>{session.tool_call_count}</td>
      <td style={{ padding: "10px 12px" }}>
        <span style={{ color: statusColor(session.final_status), fontSize: 12, fontWeight: 600 }}>
          {session.final_status ?? "running"}
        </span>
      </td>
    </tr>
  );
}

// ---- Event timeline row -----------------------------------------------------

function EventTimelineRow({ event }: { event: EventRow }) {
  const [expanded, setExpanded] = useState(false);
  const isSideEffect = event.side_effect === 1;
  const isError = event.status === "error";

  return (
    <>
      <tr
        onClick={() => setExpanded((v) => !v)}
        style={{
          cursor: "pointer",
          background: isError ? "#1e0a0a" : isSideEffect ? "#13100a" : "transparent",
          borderBottom: "1px solid #27272a",
        }}
      >
        <td
          style={{ padding: "8px 12px", fontFamily: "monospace", fontSize: 12, color: "#71717a" }}
        >
          {event.started_at ? fmtTs(event.started_at) : "—"}
        </td>
        <td style={{ padding: "8px 12px", fontSize: 13, fontWeight: 500 }}>
          {event.tool_name ?? event.event_type}
          {isError && (
            <span
              style={{
                marginLeft: 6,
                fontSize: 10,
                color: "#f87171",
                fontWeight: 700,
                background: "#450a0a",
                padding: "1px 5px",
                borderRadius: 3,
              }}
            >
              ERROR
            </span>
          )}
          {isSideEffect && (
            <span style={{ marginLeft: 6, fontSize: 10, color: "#fb923c", fontWeight: 600 }}>
              SIDE-EFFECT
            </span>
          )}
          {event.requires_confirm === 1 && (
            <span style={{ marginLeft: 6, fontSize: 10, color: "#facc15", fontWeight: 600 }}>
              CONFIRM
            </span>
          )}
        </td>
        <td style={{ padding: "8px 12px", fontSize: 12, color: "#a1a1aa" }}>
          {event.latency_ms != null ? `${event.latency_ms}ms` : "—"}
        </td>
        <td style={{ padding: "8px 12px" }}>
          <span style={{ color: statusColor(event.status), fontSize: 12, fontWeight: 600 }}>
            {event.status ?? "—"}
          </span>
        </td>
      </tr>
      {expanded && (
        <tr style={{ background: "#18181b" }}>
          <td colSpan={4} style={{ padding: "8px 16px 12px" }}>
            {event.args_summary && (
              <div style={{ marginBottom: 6 }}>
                <span style={{ fontSize: 11, color: "#71717a", fontWeight: 600 }}>ARGS: </span>
                <span style={{ fontFamily: "monospace", fontSize: 12, color: "#d4d4d8" }}>
                  {event.args_summary}
                </span>
              </div>
            )}
            {event.result_summary && (
              <div style={{ marginBottom: 6 }}>
                <span style={{ fontSize: 11, color: "#71717a", fontWeight: 600 }}>RESULT: </span>
                <span style={{ fontFamily: "monospace", fontSize: 12, color: "#d4d4d8" }}>
                  {event.result_summary}
                </span>
              </div>
            )}
            {event.error_message && (
              <div>
                <span style={{ fontSize: 11, color: "#f87171", fontWeight: 600 }}>ERROR: </span>
                <span style={{ fontFamily: "monospace", fontSize: 12, color: "#fca5a5" }}>
                  {event.error_message}
                </span>
              </div>
            )}
          </td>
        </tr>
      )}
    </>
  );
}

// ---- Session detail panel ---------------------------------------------------

function SessionDetail({ sessionId }: { sessionId: string }) {
  const { data, isLoading, error } = useQuery({
    queryKey: ["session", sessionId],
    queryFn: () => fetchSessionDetail(sessionId),
  });

  if (isLoading) return <LoadingState message="Loading events…" />;
  if (error) return <ErrorState error={error} />;
  if (!data) return null;

  const { session, events } = data;

  return (
    <div>
      <div style={{ marginBottom: 16, display: "flex", gap: 24, alignItems: "baseline" }}>
        <span style={{ fontFamily: "monospace", fontSize: 13, color: "#71717a" }}>
          {session.session_id}
        </span>
        <span style={{ fontSize: 13, color: "#a1a1aa" }}>{fmtTs(session.started_at)}</span>
        <span style={{ fontSize: 13, color: "#a1a1aa" }}>{fmtDuration(session.duration_ms)}</span>
        <span style={{ color: statusColor(session.final_status), fontSize: 13, fontWeight: 600 }}>
          {session.final_status ?? "running"}
        </span>
      </div>

      {events.length === 0 ? (
        <div style={{ color: "#52525b", fontSize: 14 }}>No events recorded.</div>
      ) : (
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead>
            <tr style={{ borderBottom: "1px solid #3f3f46", textAlign: "left" }}>
              {["Time", "Tool", "Latency", "Status"].map((h) => (
                <th
                  key={h}
                  style={{ padding: "6px 12px", fontSize: 11, color: "#71717a", fontWeight: 600 }}
                >
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {events.map((e) => (
              <EventTimelineRow key={e.event_id} event={e} />
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

// ---- Main page --------------------------------------------------------------

export function SessionTimeline() {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const { data, isLoading, error } = useQuery({
    queryKey: ["sessions"],
    queryFn: fetchSessions,
    refetchInterval: 10_000,
  });

  if (isLoading) return <LoadingState />;
  if (error) return <ErrorState error={error} />;

  const sessions = data?.sessions ?? [];

  return (
    <div>
      <h1 style={{ fontSize: 20, fontWeight: 700, marginBottom: 20 }}>Sessions</h1>

      <div
        style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 24, alignItems: "start" }}
      >
        {/* Session list */}
        <div
          style={{
            background: "#18181b",
            borderRadius: 8,
            border: "1px solid #27272a",
            overflow: "hidden",
          }}
        >
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead>
              <tr style={{ borderBottom: "1px solid #3f3f46", textAlign: "left" }}>
                {["ID", "Agent", "Started", "Duration", "Tools", "Status"].map((h) => (
                  <th
                    key={h}
                    style={{
                      padding: "10px 12px",
                      fontSize: 11,
                      color: "#71717a",
                      fontWeight: 600,
                    }}
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {sessions.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    style={{ padding: 32, textAlign: "center", color: "#52525b", fontSize: 14 }}
                  >
                    No sessions recorded yet.
                  </td>
                </tr>
              ) : (
                sessions.map((s) => (
                  <SessionListRow
                    key={s.session_id}
                    session={s}
                    isSelected={s.session_id === selectedId}
                    onClick={() =>
                      setSelectedId((prev) => (prev === s.session_id ? null : s.session_id))
                    }
                  />
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Event timeline */}
        <div
          style={{
            background: "#18181b",
            borderRadius: 8,
            border: "1px solid #27272a",
            padding: 16,
          }}
        >
          {selectedId ? (
            <SessionDetail sessionId={selectedId} />
          ) : (
            <div style={{ color: "#52525b", fontSize: 14, padding: 32, textAlign: "center" }}>
              Click a session to view its event timeline.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
