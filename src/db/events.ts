import type Database from "better-sqlite3";

export type EventRow = {
  event_id: string;
  trace_id: string;
  span_id: string;
  parent_span_id: string | null;
  session_id: string;
  event_type: string;
  tool_name: string | null;
  tool_kind: string | null;
  started_at: number;
  ended_at: number | null;
  latency_ms: number | null;
  status: string | null;
  error_type: string | null;
  error_message: string | null;
  args_summary: string | null;
  result_summary: string | null;
  retry_count: number;
  side_effect: number;
  requires_confirm: number;
  target_system: string | null;
};

export type InsertEventParams = Partial<EventRow> & {
  event_id: string;
  trace_id: string;
  span_id: string;
  session_id: string;
  event_type: string;
  started_at: number;
};

export function insertEvent(db: Database.Database, params: InsertEventParams): void {
  db.prepare(
    `INSERT OR IGNORE INTO events (
       event_id, trace_id, span_id, parent_span_id,
       session_id, event_type, tool_name, tool_kind,
       started_at, ended_at, latency_ms, status,
       error_type, error_message, args_summary, result_summary,
       retry_count, side_effect, requires_confirm, target_system
     ) VALUES (
       @event_id, @trace_id, @span_id, @parent_span_id,
       @session_id, @event_type, @tool_name, @tool_kind,
       @started_at, @ended_at, @latency_ms, @status,
       @error_type, @error_message, @args_summary, @result_summary,
       @retry_count, @side_effect, @requires_confirm, @target_system
     )`,
  ).run({
    parent_span_id: null,
    tool_name: null,
    tool_kind: null,
    ended_at: null,
    latency_ms: null,
    status: null,
    error_type: null,
    error_message: null,
    args_summary: null,
    result_summary: null,
    retry_count: 0,
    side_effect: 0,
    requires_confirm: 0,
    target_system: null,
    ...params,
  });
}

export function getEventsBySession(
  db: Database.Database,
  sessionId: string,
  limit = 1000,
): EventRow[] {
  return db
    .prepare(
      `SELECT * FROM events
       WHERE session_id = ?
       ORDER BY started_at ASC
       LIMIT ?`,
    )
    .all(sessionId, limit) as EventRow[];
}

export function getRiskyEvents(
  db: Database.Database,
  opts: { sessionId?: string; limit?: number },
): EventRow[] {
  const limit = opts.limit ?? 200;
  if (opts.sessionId) {
    return db
      .prepare(
        `SELECT * FROM events
         WHERE (side_effect = 1 OR requires_confirm = 1)
           AND session_id = ?
         ORDER BY started_at DESC LIMIT ?`,
      )
      .all(opts.sessionId, limit) as EventRow[];
  }
  return db
    .prepare(
      `SELECT * FROM events
       WHERE (side_effect = 1 OR requires_confirm = 1)
       ORDER BY started_at DESC LIMIT ?`,
    )
    .all(limit) as EventRow[];
}
