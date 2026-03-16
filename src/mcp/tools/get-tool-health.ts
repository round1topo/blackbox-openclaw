import type Database from "better-sqlite3";

/**
 * Minimum sample count required before P95 is considered statistically
 * meaningful. Below this threshold we return null and expose the sample count
 * so callers can warn users instead of displaying a misleading number.
 *
 * Rationale: NTILE(20) with < 20 rows collapses multiple buckets, making
 * bucket-19 equivalent to MAX() rather than the true 95th percentile.
 */
export const P95_MIN_SAMPLES = 20;

export type ToolHealthEntry = {
  tool_name: string;
  call_count: number;
  success_count: number;
  error_count: number;
  success_rate: number;
  avg_latency_ms: number | null;
  /**
   * P95 latency in ms. null when call_count < P95_MIN_SAMPLES — not enough
   * data to produce a statistically meaningful estimate.
   */
  p95_latency_ms: number | null;
  /** True when p95_latency_ms is null due to insufficient sample count. */
  p95_insufficient_samples: boolean;
};

export type ToolHealthResult = {
  tools: ToolHealthEntry[];
  since?: string;
};

export type ToolHealthInput = {
  since?: string; // ISO date string e.g. "2026-03-01"
};

/**
 * P95 via NTILE(20) — only emitted for tools with >= P95_MIN_SAMPLES calls.
 * The inner WHERE filters to the qualifying tools before windowing.
 */
const P95_QUERY = `
WITH counts AS (
  SELECT tool_name, COUNT(*) AS n
  FROM events
  WHERE event_type = 'tool_call_finished'
    AND latency_ms IS NOT NULL
    AND (:since IS NULL OR date(started_at / 1000, 'unixepoch') >= :since)
  GROUP BY tool_name
  HAVING n >= :min_samples
),
ranked AS (
  SELECT e.tool_name, e.latency_ms,
    NTILE(20) OVER (PARTITION BY e.tool_name ORDER BY e.latency_ms) AS bucket
  FROM events e
  JOIN counts c ON c.tool_name = e.tool_name
  WHERE e.event_type = 'tool_call_finished'
    AND e.latency_ms IS NOT NULL
    AND (:since IS NULL OR date(e.started_at / 1000, 'unixepoch') >= :since)
)
SELECT tool_name, MAX(latency_ms) AS p95
FROM ranked
WHERE bucket = 19
GROUP BY tool_name
`;

const STATS_QUERY = `
SELECT
  tool_name,
  COUNT(*)                                          AS call_count,
  SUM(CASE WHEN status = 'ok'    THEN 1 ELSE 0 END) AS success_count,
  SUM(CASE WHEN status = 'error' THEN 1 ELSE 0 END) AS error_count,
  AVG(latency_ms)                                   AS avg_latency_ms
FROM events
WHERE event_type = 'tool_call_finished'
  AND tool_name IS NOT NULL
  AND (:since IS NULL OR date(started_at / 1000, 'unixepoch') >= :since)
GROUP BY tool_name
ORDER BY call_count DESC
`;

export function getToolHealth(db: Database.Database, input: ToolHealthInput): ToolHealthResult {
  const since = input.since ?? null;

  const stats = db.prepare(STATS_QUERY).all({ since }) as {
    tool_name: string;
    call_count: number;
    success_count: number;
    error_count: number;
    avg_latency_ms: number | null;
  }[];

  const p95Rows = db.prepare(P95_QUERY).all({ since, min_samples: P95_MIN_SAMPLES }) as {
    tool_name: string;
    p95: number;
  }[];
  const p95Map = new Map(p95Rows.map((r) => [r.tool_name, r.p95]));

  const tools: ToolHealthEntry[] = stats.map((s) => {
    const insufficientSamples = s.call_count < P95_MIN_SAMPLES;
    return {
      tool_name: s.tool_name,
      call_count: s.call_count,
      success_count: s.success_count,
      error_count: s.error_count,
      success_rate: s.call_count > 0 ? Math.round((s.success_count / s.call_count) * 100) : 0,
      avg_latency_ms: s.avg_latency_ms != null ? Math.round(s.avg_latency_ms) : null,
      p95_latency_ms: insufficientSamples ? null : (p95Map.get(s.tool_name) ?? null),
      p95_insufficient_samples: insufficientSamples,
    };
  });

  return { tools, since: since ?? undefined };
}
