// ---- Sessions ----

export type SessionRow = {
  session_id: string;
  agent_id: string;
  started_at: number; // unix ms
  ended_at: number | null;
  duration_ms: number | null;
  tool_call_count: number;
  error_count: number;
  final_status: "ok" | "error" | "aborted" | null;
};

export type EventRow = {
  event_id: string;
  trace_id: string;
  span_id: string;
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
  side_effect: number; // SQLite 0/1
  requires_confirm: number;
  target_system: string | null;
};

export type SessionsResponse = { sessions: SessionRow[]; total: number };
export type SessionDetailResponse = { session: SessionRow; events: EventRow[] };

// ---- Risky events ----

export type RiskyEventsResponse = { events: EventRow[]; total: number };

// ---- Tool health ----

export type ToolHealthEntry = {
  tool_name: string;
  call_count: number;
  success_count: number;
  error_count: number;
  success_rate: number;
  avg_latency_ms: number | null;
  p95_latency_ms: number | null;
  p95_insufficient_samples: boolean;
};

export type ToolHealthResponse = { tools: ToolHealthEntry[]; since?: string };

// ---- Error summary ----

export type ErrorSummaryEntry = {
  tool_name: string;
  error_type: string | null;
  error_count: number;
  last_seen_at: number; // unix ms
  sample_message: string | null;
};

export type ErrorSummaryResponse = { errors: ErrorSummaryEntry[]; since?: string };
