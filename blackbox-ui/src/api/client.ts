import type {
  SessionsResponse,
  SessionDetailResponse,
  RiskyEventsResponse,
  ToolHealthResponse,
  ErrorSummaryResponse,
} from "../types/api.js";

const BASE = "/api";

async function get<T>(path: string): Promise<T> {
  const res = await fetch(`${BASE}${path}`);
  if (!res.ok) {
    const text = await res.text().catch(() => res.statusText);
    throw new Error(`${res.status} ${text}`);
  }
  return res.json() as Promise<T>;
}

export function fetchSessions(): Promise<SessionsResponse> {
  return get("/sessions");
}

export function fetchSessionDetail(id: string): Promise<SessionDetailResponse> {
  return get(`/sessions/${encodeURIComponent(id)}`);
}

export function fetchRiskyEvents(opts?: {
  sessionId?: string;
  limit?: number;
}): Promise<RiskyEventsResponse> {
  const params = new URLSearchParams();
  if (opts?.sessionId) params.set("session_id", opts.sessionId);
  if (opts?.limit != null) params.set("limit", String(opts.limit));
  const qs = params.toString();
  return get(`/events/risky${qs ? `?${qs}` : ""}`);
}

export function fetchToolHealth(opts?: { since?: string }): Promise<ToolHealthResponse> {
  const params = new URLSearchParams();
  if (opts?.since) params.set("since", opts.since);
  const qs = params.toString();
  return get(`/stats/health${qs ? `?${qs}` : ""}`);
}

export function fetchErrorSummary(opts?: {
  since?: string;
  limit?: number;
}): Promise<ErrorSummaryResponse> {
  const params = new URLSearchParams();
  if (opts?.since) params.set("since", opts.since);
  if (opts?.limit != null) params.set("limit", String(opts.limit));
  const qs = params.toString();
  return get(`/stats/errors${qs ? `?${qs}` : ""}`);
}
