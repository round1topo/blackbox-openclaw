import type Database from "better-sqlite3";

export type ErrorSummaryEntry = {
  tool_name: string;
  error_type: string | null;
  error_count: number;
  last_seen_at: number;
  sample_message: string | null;
};

export type ErrorSummaryResult = {
  errors: ErrorSummaryEntry[];
  since?: string;
};

export type ErrorSummaryInput = {
  since?: string;
  limit?: number;
};

const QUERY = `
SELECT
  tool_name,
  error_type,
  COUNT(*)          AS error_count,
  MAX(started_at)   AS last_seen_at,
  MAX(error_message) AS sample_message
FROM events
WHERE event_type = 'tool_call_finished'
  AND status = 'error'
  AND tool_name IS NOT NULL
  AND (:since IS NULL OR date(started_at / 1000, 'unixepoch') >= :since)
GROUP BY tool_name, error_type
ORDER BY error_count DESC
LIMIT :limit
`;

export function getErrorSummary(
  db: Database.Database,
  input: ErrorSummaryInput,
): ErrorSummaryResult {
  const since = input.since ?? null;
  const limit = input.limit ?? 100;

  const errors = db.prepare(QUERY).all({ since, limit }) as ErrorSummaryEntry[];

  return { errors, since: since ?? undefined };
}
