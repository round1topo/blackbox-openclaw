import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { fetchRiskyEvents } from "../api/client.js";
import { LoadingState, ErrorState } from "../components/LoadingState.js";
import type { EventRow } from "../types/api.js";

function fmtTs(ms: number): string {
  return new Date(ms).toLocaleString();
}

function RiskBadge({ event }: { event: EventRow }) {
  const tags: string[] = [];
  if (event.side_effect === 1) tags.push("SIDE-EFFECT");
  if (event.requires_confirm === 1) tags.push("CONFIRM");
  return (
    <span style={{ display: "flex", gap: 4 }}>
      {tags.map((t) => (
        <span
          key={t}
          style={{
            background: t === "SIDE-EFFECT" ? "#431407" : "#422006",
            color: t === "SIDE-EFFECT" ? "#fb923c" : "#fbbf24",
            fontSize: 10,
            fontWeight: 700,
            padding: "1px 5px",
            borderRadius: 4,
          }}
        >
          {t}
        </span>
      ))}
    </span>
  );
}

function EventRow_({
  event,
  expanded,
  onToggle,
}: {
  event: EventRow;
  expanded: boolean;
  onToggle: () => void;
}) {
  return (
    <>
      <tr onClick={onToggle} style={{ cursor: "pointer", borderBottom: "1px solid #27272a" }}>
        <td
          style={{ padding: "10px 12px", fontSize: 12, color: "#71717a", fontFamily: "monospace" }}
        >
          {fmtTs(event.started_at)}
        </td>
        <td style={{ padding: "10px 12px", fontSize: 13, fontWeight: 500 }}>
          {event.tool_name ?? "—"}
        </td>
        <td style={{ padding: "10px 12px" }}>
          <RiskBadge event={event} />
        </td>
        <td style={{ padding: "10px 12px", fontSize: 12, color: "#a1a1aa" }}>
          {event.target_system ?? "—"}
        </td>
        <td
          style={{ padding: "10px 12px", fontSize: 12, color: "#71717a", fontFamily: "monospace" }}
        >
          {event.session_id.slice(0, 8)}…
        </td>
        <td style={{ padding: "10px 12px" }}>
          <span
            style={{
              color:
                event.status === "ok"
                  ? "#34d399"
                  : event.status === "error"
                    ? "#f87171"
                    : "#71717a",
              fontSize: 12,
              fontWeight: 600,
            }}
          >
            {event.status ?? "—"}
          </span>
        </td>
      </tr>
      {expanded && (
        <tr style={{ background: "#18181b" }}>
          <td colSpan={6} style={{ padding: "8px 16px 12px" }}>
            {event.args_summary && (
              <div style={{ marginBottom: 6 }}>
                <span style={{ fontSize: 11, color: "#71717a", fontWeight: 600 }}>ARGS: </span>
                <span style={{ fontFamily: "monospace", fontSize: 12, color: "#d4d4d8" }}>
                  {event.args_summary}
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

export function HighRiskAudit() {
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [filterSession, setFilterSession] = useState("");

  const { data, isLoading, error } = useQuery({
    queryKey: ["risky-events", filterSession],
    queryFn: () =>
      fetchRiskyEvents({
        sessionId: filterSession || undefined,
        limit: 500,
      }),
    refetchInterval: 15_000,
  });

  if (isLoading) return <LoadingState />;
  if (error) return <ErrorState error={error} />;

  const events = data?.events ?? [];

  return (
    <div>
      <div style={{ display: "flex", alignItems: "baseline", gap: 16, marginBottom: 20 }}>
        <h1 style={{ fontSize: 20, fontWeight: 700 }}>High Risk Audit</h1>
        <span style={{ fontSize: 13, color: "#71717a" }}>{events.length} events</span>
      </div>

      {/* Filter bar */}
      <div style={{ marginBottom: 16 }}>
        <input
          type="text"
          placeholder="Filter by session ID…"
          value={filterSession}
          onChange={(e) => setFilterSession(e.target.value)}
          style={{
            background: "#27272a",
            border: "1px solid #3f3f46",
            borderRadius: 6,
            padding: "6px 12px",
            color: "#e4e4e7",
            fontSize: 13,
            width: 320,
            outline: "none",
          }}
        />
      </div>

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
              {["Time", "Tool", "Risk Tags", "Target", "Session", "Status"].map((h) => (
                <th
                  key={h}
                  style={{ padding: "10px 12px", fontSize: 11, color: "#71717a", fontWeight: 600 }}
                >
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {events.length === 0 ? (
              <tr>
                <td
                  colSpan={6}
                  style={{ padding: 32, textAlign: "center", color: "#52525b", fontSize: 14 }}
                >
                  No high-risk events found.
                </td>
              </tr>
            ) : (
              events.map((e) => (
                <EventRow_
                  key={e.event_id}
                  event={e}
                  expanded={expandedId === e.event_id}
                  onToggle={() =>
                    setExpandedId((prev) => (prev === e.event_id ? null : e.event_id))
                  }
                />
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
