import type Database from "better-sqlite3";

export type ToolStatRow = {
  date: string;
  tool_name: string;
  call_count: number;
  success_count: number;
  error_count: number;
  total_latency: number;
  min_latency: number | null;
  max_latency: number | null;
};

export type UpsertToolStatParams = {
  date: string;
  tool_name: string;
  latency_ms: number;
  is_success: boolean;
};

export function upsertToolStat(db: Database.Database, params: UpsertToolStatParams): void {
  db.prepare(
    `INSERT INTO tool_stats_daily (date, tool_name, call_count, success_count, error_count, total_latency, min_latency, max_latency)
     VALUES (@date, @tool_name, 1, @success, @error, @latency_ms, @latency_ms, @latency_ms)
     ON CONFLICT(date, tool_name) DO UPDATE SET
       call_count    = call_count + 1,
       success_count = success_count + @success,
       error_count   = error_count   + @error,
       total_latency = total_latency + @latency_ms,
       min_latency   = CASE WHEN min_latency IS NULL OR @latency_ms < min_latency THEN @latency_ms ELSE min_latency END,
       max_latency   = CASE WHEN max_latency IS NULL OR @latency_ms > max_latency THEN @latency_ms ELSE max_latency END`,
  ).run({
    date: params.date,
    tool_name: params.tool_name,
    latency_ms: params.latency_ms,
    success: params.is_success ? 1 : 0,
    error: params.is_success ? 0 : 1,
  });
}

export function getToolStats(db: Database.Database, date?: string): ToolStatRow[] {
  if (date) {
    return db
      .prepare(`SELECT * FROM tool_stats_daily WHERE date = ? ORDER BY call_count DESC`)
      .all(date) as ToolStatRow[];
  }
  return db
    .prepare(`SELECT * FROM tool_stats_daily ORDER BY date DESC, call_count DESC`)
    .all() as ToolStatRow[];
}
