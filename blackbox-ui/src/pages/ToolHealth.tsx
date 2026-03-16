import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { fetchToolHealth } from "../api/client.js";
import { LoadingState, ErrorState } from "../components/LoadingState.js";
import type { ToolHealthEntry } from "../types/api.js";

function SuccessBar({ rate }: { rate: number }) {
  const color = rate >= 90 ? "#34d399" : rate >= 70 ? "#fbbf24" : "#f87171";
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
      <div
        style={{
          width: 80,
          height: 6,
          background: "#27272a",
          borderRadius: 3,
          overflow: "hidden",
        }}
      >
        <div style={{ width: `${rate}%`, height: "100%", background: color, borderRadius: 3 }} />
      </div>
      <span style={{ fontSize: 12, color, fontWeight: 600 }}>{rate}%</span>
    </div>
  );
}

function LatencyCell({ entry }: { entry: ToolHealthEntry }) {
  if (entry.p95_insufficient_samples) {
    return (
      <span
        title={`p95 unavailable — only ${entry.call_count} sample${entry.call_count === 1 ? "" : "s"} (need 20+)`}
        style={{ color: "#52525b", fontSize: 12 }}
      >
        p95 n/a
        <span
          style={{
            marginLeft: 4,
            fontSize: 10,
            background: "#1c1917",
            color: "#78716c",
            border: "1px solid #292524",
            borderRadius: 4,
            padding: "1px 4px",
          }}
        >
          &lt;20
        </span>
      </span>
    );
  }
  return (
    <span style={{ fontFamily: "monospace", fontSize: 13 }}>
      {entry.p95_latency_ms != null ? `${entry.p95_latency_ms}ms` : "—"}
    </span>
  );
}

function HealthRow({ entry }: { entry: ToolHealthEntry }) {
  return (
    <tr style={{ borderBottom: "1px solid #27272a" }}>
      <td style={{ padding: "10px 12px", fontSize: 13, fontWeight: 500 }}>{entry.tool_name}</td>
      <td style={{ padding: "10px 12px", fontSize: 13, fontFamily: "monospace" }}>
        {entry.call_count}
      </td>
      <td style={{ padding: "10px 12px" }}>
        <SuccessBar rate={entry.success_rate} />
      </td>
      <td style={{ padding: "10px 12px", fontSize: 13, color: "#a1a1aa", fontFamily: "monospace" }}>
        {entry.avg_latency_ms != null ? `${entry.avg_latency_ms}ms` : "—"}
      </td>
      <td style={{ padding: "10px 12px" }}>
        <LatencyCell entry={entry} />
      </td>
      <td style={{ padding: "10px 12px", fontSize: 13, color: "#f87171", fontFamily: "monospace" }}>
        {entry.error_count > 0 ? entry.error_count : <span style={{ color: "#52525b" }}>0</span>}
      </td>
    </tr>
  );
}

export function ToolHealth() {
  const [since, setSince] = useState("");

  const { data, isLoading, error } = useQuery({
    queryKey: ["tool-health", since],
    queryFn: () => fetchToolHealth({ since: since || undefined }),
    refetchInterval: 30_000,
  });

  if (isLoading) return <LoadingState />;
  if (error) return <ErrorState error={error} />;

  const tools = data?.tools ?? [];
  const lowSampleCount = tools.filter((t) => t.p95_insufficient_samples).length;

  return (
    <div>
      <div style={{ display: "flex", alignItems: "baseline", gap: 16, marginBottom: 20 }}>
        <h1 style={{ fontSize: 20, fontWeight: 700 }}>Tool Health</h1>
        <span style={{ fontSize: 13, color: "#71717a" }}>{tools.length} tools</span>
      </div>

      {/* Filter + warning row */}
      <div
        style={{
          display: "flex",
          gap: 12,
          alignItems: "center",
          marginBottom: 16,
          flexWrap: "wrap",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <label style={{ fontSize: 13, color: "#71717a" }}>Since:</label>
          <input
            type="date"
            value={since}
            onChange={(e) => setSince(e.target.value)}
            style={{
              background: "#27272a",
              border: "1px solid #3f3f46",
              borderRadius: 6,
              padding: "5px 10px",
              color: "#e4e4e7",
              fontSize: 13,
              outline: "none",
            }}
          />
          {since && (
            <button
              onClick={() => setSince("")}
              style={{
                background: "transparent",
                border: "none",
                color: "#71717a",
                cursor: "pointer",
                fontSize: 13,
              }}
            >
              ✕
            </button>
          )}
        </div>
        {lowSampleCount > 0 && (
          <span
            style={{
              fontSize: 12,
              background: "#1c1917",
              color: "#78716c",
              border: "1px solid #292524",
              borderRadius: 6,
              padding: "4px 10px",
            }}
          >
            {lowSampleCount} tool{lowSampleCount > 1 ? "s" : ""} with &lt;20 samples — p95
            suppressed
          </span>
        )}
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
              {["Tool", "Calls", "Success Rate", "Avg Latency", "P95 Latency", "Errors"].map(
                (h) => (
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
                ),
              )}
            </tr>
          </thead>
          <tbody>
            {tools.length === 0 ? (
              <tr>
                <td
                  colSpan={6}
                  style={{ padding: 32, textAlign: "center", color: "#52525b", fontSize: 14 }}
                >
                  No tool call data yet.
                </td>
              </tr>
            ) : (
              tools.map((t) => <HealthRow key={t.tool_name} entry={t} />)
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
