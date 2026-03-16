import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { fetchErrorSummary } from "../api/client.js";
import { LoadingState, ErrorState } from "../components/LoadingState.js";
import type { ErrorSummaryEntry } from "../types/api.js";

function fmtTs(ms: number): string {
  return new Date(ms).toLocaleString();
}

function ErrorRow({ entry }: { entry: ErrorSummaryEntry }) {
  const [expanded, setExpanded] = useState(false);
  return (
    <>
      <tr
        onClick={() => setExpanded((v) => !v)}
        style={{ cursor: "pointer", borderBottom: "1px solid #27272a" }}
      >
        <td style={{ padding: "10px 12px", fontSize: 13, fontWeight: 500 }}>{entry.tool_name}</td>
        <td
          style={{ padding: "10px 12px", fontSize: 12, fontFamily: "monospace", color: "#fca5a5" }}
        >
          {entry.error_type ?? <span style={{ color: "#52525b" }}>—</span>}
        </td>
        <td
          style={{
            padding: "10px 12px",
            fontSize: 13,
            fontFamily: "monospace",
            color: "#f87171",
            fontWeight: 600,
          }}
        >
          {entry.error_count}
        </td>
        <td style={{ padding: "10px 12px", fontSize: 12, color: "#71717a" }}>
          {fmtTs(entry.last_seen_at)}
        </td>
      </tr>
      {expanded && entry.sample_message && (
        <tr style={{ background: "#1e0a0a" }}>
          <td colSpan={4} style={{ padding: "8px 16px 12px" }}>
            <span style={{ fontSize: 11, color: "#f87171", fontWeight: 600 }}>SAMPLE: </span>
            <span style={{ fontFamily: "monospace", fontSize: 12, color: "#fca5a5" }}>
              {entry.sample_message}
            </span>
          </td>
        </tr>
      )}
    </>
  );
}

export function ErrorAttribution() {
  const [since, setSince] = useState("");

  const { data, isLoading, error } = useQuery({
    queryKey: ["error-summary", since],
    queryFn: () => fetchErrorSummary({ since: since || undefined, limit: 200 }),
    refetchInterval: 30_000,
  });

  if (isLoading) return <LoadingState />;
  if (error) return <ErrorState error={error} />;

  const errors = data?.errors ?? [];
  const totalErrors = errors.reduce((sum, e) => sum + e.error_count, 0);

  return (
    <div>
      <div style={{ display: "flex", alignItems: "baseline", gap: 16, marginBottom: 20 }}>
        <h1 style={{ fontSize: 20, fontWeight: 700 }}>Error Attribution</h1>
        {totalErrors > 0 && (
          <span style={{ fontSize: 13, color: "#f87171", fontWeight: 600 }}>
            {totalErrors} total errors
          </span>
        )}
      </div>

      {/* Filter */}
      <div style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 16 }}>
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
              {["Tool", "Error Type", "Count", "Last Seen"].map((h) => (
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
            {errors.length === 0 ? (
              <tr>
                <td
                  colSpan={4}
                  style={{ padding: 32, textAlign: "center", color: "#52525b", fontSize: 14 }}
                >
                  No errors recorded
                  {since ? ` since ${since}` : ""}.
                </td>
              </tr>
            ) : (
              errors.map((e, i) => (
                <ErrorRow key={`${e.tool_name}-${e.error_type ?? ""}-${i}`} entry={e} />
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
