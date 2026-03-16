import type Database from "better-sqlite3";
import { insertEvent } from "../db/events.js";
import { upsertToolStat } from "../db/tool-stats.js";
import type { NormalizedEvent } from "./types.js";

function toDateString(ts: number): string {
  return new Date(ts).toISOString().slice(0, 10);
}

/**
 * Synchronously persists a NormalizedEvent to SQLite.
 * Runs in <1 ms (WAL mode, no network I/O).
 */
export function writeEvent(db: Database.Database, event: NormalizedEvent): void {
  insertEvent(db, {
    event_id: event.event_id,
    trace_id: event.trace_id,
    span_id: event.span_id,
    parent_span_id: event.parent_span_id,
    session_id: event.session_id,
    event_type: event.event_type,
    tool_name: event.tool_name,
    tool_kind: event.tool_kind,
    started_at: event.started_at,
    ended_at: event.ended_at,
    latency_ms: event.latency_ms,
    status: event.status,
    error_type: event.error_type,
    error_message: event.error_message,
    args_summary: event.args_summary,
    result_summary: event.result_summary,
    retry_count: event.retry_count ?? 0,
    side_effect: event.side_effect ? 1 : 0,
    requires_confirm: event.requires_confirmation ? 1 : 0,
    target_system: event.target_system,
  });

  // Update daily aggregates for tool_call_finished events
  if (event.event_type === "tool_call_finished" && event.tool_name && event.latency_ms != null) {
    upsertToolStat(db, {
      date: toDateString(event.started_at),
      tool_name: event.tool_name,
      latency_ms: event.latency_ms,
      is_success: event.status === "ok",
    });
  }
}
