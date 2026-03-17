import type Database from "better-sqlite3";

export type SessionRow = {
  session_id: string;
  agent_id: string;
  started_at: number;
  ended_at: number | null;
  duration_ms: number | null;
  tool_call_count: number;
  error_count: number;
  final_status: "ok" | "error" | "aborted" | null;
};

export type InsertSessionParams = {
  session_id: string;
  agent_id: string;
  started_at: number;
};

export type UpdateSessionEndParams = {
  session_id: string;
  ended_at: number;
  duration_ms: number;
  tool_call_count: number;
  error_count: number;
  final_status: "ok" | "error" | "aborted";
};

export function insertSession(db: Database.Database, params: InsertSessionParams): void {
  db.prepare(
    `INSERT OR IGNORE INTO sessions (session_id, agent_id, started_at)
     VALUES (@session_id, @agent_id, @started_at)`,
  ).run(params);
}

export function updateSessionEnd(db: Database.Database, params: UpdateSessionEndParams): void {
  db.prepare(
    `UPDATE sessions
     SET ended_at = @ended_at,
         duration_ms = @duration_ms,
         tool_call_count = @tool_call_count,
         error_count = @error_count,
         final_status = @final_status
     WHERE session_id = @session_id`,
  ).run(params);
}

export function getSession(db: Database.Database, sessionId: string): SessionRow | null {
  return (
    (db.prepare(`SELECT * FROM sessions WHERE session_id = ?`).get(sessionId) as
      | SessionRow
      | undefined) ?? null
  );
}

export function listSessions(db: Database.Database, limit = 50): SessionRow[] {
  return db
    .prepare(`SELECT * FROM sessions ORDER BY started_at DESC LIMIT ?`)
    .all(limit) as SessionRow[];
}

export function getLatestSession(db: Database.Database): SessionRow | null {
  return (
    (db
      .prepare(`SELECT * FROM sessions ORDER BY started_at DESC LIMIT 1`)
      .get() as SessionRow | undefined) ?? null
  );
}
