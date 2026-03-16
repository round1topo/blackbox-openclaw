import type Database from "better-sqlite3";

const DDL_SESSIONS = `
CREATE TABLE IF NOT EXISTS sessions (
  session_id       TEXT PRIMARY KEY,
  agent_id         TEXT NOT NULL,
  started_at       INTEGER NOT NULL,
  ended_at         INTEGER,
  duration_ms      INTEGER,
  tool_call_count  INTEGER DEFAULT 0,
  error_count      INTEGER DEFAULT 0,
  final_status     TEXT CHECK(final_status IN ('ok','error','aborted'))
)`;

const DDL_EVENTS = `
CREATE TABLE IF NOT EXISTS events (
  event_id         TEXT PRIMARY KEY,
  trace_id         TEXT NOT NULL,
  span_id          TEXT NOT NULL,
  parent_span_id   TEXT,
  session_id       TEXT NOT NULL,
  event_type       TEXT NOT NULL,
  tool_name        TEXT,
  tool_kind        TEXT,
  started_at       INTEGER NOT NULL,
  ended_at         INTEGER,
  latency_ms       INTEGER,
  status           TEXT,
  error_type       TEXT,
  error_message    TEXT,
  args_summary     TEXT,
  result_summary   TEXT,
  retry_count      INTEGER DEFAULT 0,
  side_effect      INTEGER DEFAULT 0,
  requires_confirm INTEGER DEFAULT 0,
  target_system    TEXT
)`;

const DDL_TOOL_STATS_DAILY = `
CREATE TABLE IF NOT EXISTS tool_stats_daily (
  date          TEXT NOT NULL,
  tool_name     TEXT NOT NULL,
  call_count    INTEGER DEFAULT 0,
  success_count INTEGER DEFAULT 0,
  error_count   INTEGER DEFAULT 0,
  total_latency INTEGER DEFAULT 0,
  min_latency   INTEGER,
  max_latency   INTEGER,
  UNIQUE(date, tool_name)
)`;

const DDL_INDEXES = [
  `CREATE INDEX IF NOT EXISTS idx_events_session_id ON events(session_id)`,
  `CREATE INDEX IF NOT EXISTS idx_events_tool_name  ON events(tool_name)`,
  `CREATE INDEX IF NOT EXISTS idx_events_event_type ON events(event_type)`,
  `CREATE INDEX IF NOT EXISTS idx_events_started_at ON events(started_at)`,
  `CREATE INDEX IF NOT EXISTS idx_events_side_effect ON events(side_effect)`,
];

export function applySchema(db: Database.Database): void {
  db.exec(DDL_SESSIONS);
  db.exec(DDL_EVENTS);
  db.exec(DDL_TOOL_STATS_DAILY);
  for (const idx of DDL_INDEXES) {
    db.exec(idx);
  }
}
