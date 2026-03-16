import Database from "better-sqlite3";
import { describe, it, expect, beforeEach } from "vitest";
import { insertEvent } from "../../src/db/events.js";
import { applySchema } from "../../src/db/schema.js";
import { insertSession, updateSessionEnd } from "../../src/db/sessions.js";
import { getErrorSummary } from "../../src/mcp/tools/get-error-summary.js";
import { getSessionTimeline } from "../../src/mcp/tools/get-session-timeline.js";
import { getToolHealth } from "../../src/mcp/tools/get-tool-health.js";
import { listRiskyActions } from "../../src/mcp/tools/list-risky-actions.js";

let db: ReturnType<typeof Database>;

beforeEach(() => {
  db = new Database(":memory:");
  applySchema(db);

  insertSession(db, {
    session_id: "sess-1",
    agent_id: "agent-a",
    started_at: 1_000_000,
  });
  updateSessionEnd(db, {
    session_id: "sess-1",
    ended_at: 1_010_000,
    duration_ms: 10_000,
    tool_call_count: 3,
    error_count: 1,
    final_status: "ok",
  });

  insertEvent(db, {
    event_id: "e1",
    trace_id: "t1",
    span_id: "sp1",
    session_id: "sess-1",
    event_type: "tool_call_finished",
    tool_name: "Bash",
    tool_kind: "external_write",
    started_at: 1_000_100,
    ended_at: 1_000_200,
    latency_ms: 100,
    status: "ok",
    side_effect: 1,
    requires_confirm: 0,
  });
  insertEvent(db, {
    event_id: "e2",
    trace_id: "t1",
    span_id: "sp2",
    session_id: "sess-1",
    event_type: "tool_call_finished",
    tool_name: "Read",
    tool_kind: "read_only",
    started_at: 1_000_300,
    ended_at: 1_000_310,
    latency_ms: 10,
    status: "ok",
    side_effect: 0,
    requires_confirm: 0,
  });
  insertEvent(db, {
    event_id: "e3",
    trace_id: "t1",
    span_id: "sp3",
    session_id: "sess-1",
    event_type: "tool_call_finished",
    tool_name: "Bash",
    tool_kind: "external_write",
    started_at: 1_000_500,
    ended_at: 1_000_900,
    latency_ms: 400,
    status: "error",
    error_type: "ExitCodeError",
    error_message: "exit code 1",
    side_effect: 1,
    requires_confirm: 0,
  });
});

describe("getSessionTimeline", () => {
  it("returns events for a session in order", () => {
    const result = getSessionTimeline(db, { session_id: "sess-1" });
    expect(result.events).toHaveLength(3);
    expect(result.events[0].event_id).toBe("e1");
    expect(result.events[2].event_id).toBe("e3");
  });

  it("returns empty for unknown session", () => {
    const result = getSessionTimeline(db, { session_id: "no-such" });
    expect(result.events).toHaveLength(0);
  });
});

describe("listRiskyActions", () => {
  it("returns only events with side_effect=1", () => {
    const result = listRiskyActions(db, {});
    const sideEffect = result.events.filter((e) => e.side_effect === 1);
    expect(sideEffect.length).toBeGreaterThan(0);
    expect(result.events.every((e) => e.side_effect === 1 || e.requires_confirm === 1)).toBe(true);
  });
});

describe("getToolHealth", () => {
  it("returns health stats for each tool", () => {
    const result = getToolHealth(db, {});
    const bash = result.tools.find((t) => t.tool_name === "Bash");
    expect(bash).toBeDefined();
    expect(bash?.call_count).toBe(2);
    expect(bash?.success_count).toBe(1);
    expect(bash?.error_count).toBe(1);
    // Only 2 calls < P95_MIN_SAMPLES (20), so p95 is suppressed
    expect(bash?.p95_latency_ms).toBeNull();
    expect(bash?.p95_insufficient_samples).toBe(true);
  });
});

describe("getErrorSummary", () => {
  it("returns error breakdown by tool", () => {
    const result = getErrorSummary(db, {});
    expect(result.errors.length).toBeGreaterThan(0);
    const bashErr = result.errors.find((e) => e.tool_name === "Bash");
    expect(bashErr).toBeDefined();
    expect(bashErr?.error_count).toBeGreaterThan(0);
  });
});
