import { randomUUID } from "node:crypto";
import type { NormalizedEvent } from "./types.js";

// Matches common sensitive key names, including camelCase and hyphenated variants
const SENSITIVE_KEY_RE =
  /(token|key|password|passwd|secret|credential|auth|bearer|api.?key|access.?token|refresh.?token|private)/i;
const MAX_ARGS_CHARS = 256;
const MAX_RESULT_CHARS = 256;
const MAX_REDACT_DEPTH = 5;

/**
 * Truncate a string to a maximum length, appending "…" if truncated.
 */
function truncate(value: string, max: number): string {
  if (value.length <= max) return value;
  return value.slice(0, max - 1) + "…";
}

/**
 * Recursively redact sensitive field values from a params object.
 * Replaces string values whose key matches a sensitive-key pattern with "***".
 * Depth-limited to prevent DoS on deeply nested inputs.
 */
function redactValue(value: unknown, depth: number): unknown {
  if (depth > MAX_REDACT_DEPTH) return "…";
  if (Array.isArray(value)) {
    return value.map((item) => redactValue(item, depth + 1));
  }
  if (value !== null && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      out[k] =
        SENSITIVE_KEY_RE.test(k) && typeof v === "string" ? "***" : redactValue(v, depth + 1);
    }
    return out;
  }
  return value;
}

function redactParams(params: Record<string, unknown>): Record<string, unknown> {
  return redactValue(params, 0) as Record<string, unknown>;
}

/**
 * Convert a params object to a compact summary string.
 * Redacts sensitive keys and truncates the whole thing to MAX_ARGS_CHARS.
 */
function summarizeArgs(params: Record<string, unknown>): string {
  const redacted = redactParams(params);
  let text: string;
  try {
    text = JSON.stringify(redacted);
  } catch {
    text = String(redacted);
  }
  return truncate(text, MAX_ARGS_CHARS);
}

function summarizeResult(result: unknown): string {
  let text: string;
  if (typeof result === "string") {
    text = result;
  } else {
    try {
      text = JSON.stringify(result);
    } catch {
      text = String(result);
    }
  }
  return truncate(text, MAX_RESULT_CHARS);
}

export type AfterToolCallInput = {
  sessionId: string;
  agentId: string;
  toolName: string;
  params: Record<string, unknown>;
  result?: unknown;
  durationMs?: number;
  status: "ok" | "error" | "blocked";
  errorType?: string;
  errorMessage?: string;
  toolCallId?: string;
  runId?: string;
};

export function normalizeAfterToolCall(input: AfterToolCallInput): NormalizedEvent {
  const now = Date.now();
  const startedAt = input.durationMs != null ? now - input.durationMs : now;

  return {
    event_id: randomUUID(),
    trace_id: input.runId ?? randomUUID(),
    span_id: input.toolCallId ?? randomUUID(),
    session_id: input.sessionId,
    event_type: "tool_call_finished",
    tool_name: input.toolName,
    started_at: startedAt,
    ended_at: now,
    latency_ms: input.durationMs,
    status: input.status,
    error_type: input.errorType,
    error_message: input.errorMessage,
    args_summary: summarizeArgs(input.params),
    result_summary: input.result != null ? summarizeResult(input.result) : undefined,
  };
}

export type SessionStartInput = {
  sessionId: string;
  agentId: string;
  resumedFrom?: string;
};

export function normalizeSessionStart(input: SessionStartInput): NormalizedEvent {
  const now = Date.now();
  return {
    event_id: randomUUID(),
    trace_id: randomUUID(),
    span_id: randomUUID(),
    session_id: input.sessionId,
    event_type: "session_started",
    started_at: now,
  };
}
