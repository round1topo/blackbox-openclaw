import { describe, it, expect } from "vitest";
import { normalizeAfterToolCall, normalizeSessionStart } from "../../src/collector/normalizer.js";

describe("normalizeAfterToolCall", () => {
  it("produces a NormalizedEvent with all required fields", () => {
    const evt = normalizeAfterToolCall({
      sessionId: "sess-1",
      agentId: "agent-1",
      toolName: "Bash",
      params: { command: "ls /tmp" },
      result: "file1 file2",
      durationMs: 42,
      status: "ok",
      toolCallId: "tc-1",
    });

    expect(evt.event_id).toBeTruthy();
    expect(evt.trace_id).toBeTruthy();
    expect(evt.span_id).toBeTruthy();
    expect(evt.session_id).toBe("sess-1");
    expect(evt.event_type).toBe("tool_call_finished");
    expect(evt.tool_name).toBe("Bash");
    expect(evt.latency_ms).toBe(42);
    expect(evt.status).toBe("ok");
  });

  it("truncates args_summary to 256 chars", () => {
    const bigCommand = "x".repeat(1000);
    const evt = normalizeAfterToolCall({
      sessionId: "sess-1",
      agentId: "agent-1",
      toolName: "Bash",
      params: { command: bigCommand },
      durationMs: 10,
      status: "ok",
    });
    expect(evt.args_summary).toBeDefined();
    expect(evt.args_summary!.length).toBeLessThanOrEqual(256);
  });

  it("redacts token/key/password from args_summary", () => {
    const evt = normalizeAfterToolCall({
      sessionId: "sess-1",
      agentId: "agent-1",
      toolName: "Bash",
      params: { token: "secret-abc123", command: "echo hi" },
      durationMs: 5,
      status: "ok",
    });
    expect(evt.args_summary).not.toContain("secret-abc123");
  });
});

describe("normalizeSessionStart", () => {
  it("creates a session_started event", () => {
    const evt = normalizeSessionStart({
      sessionId: "sess-2",
      agentId: "agent-2",
    });
    expect(evt.event_type).toBe("session_started");
    expect(evt.session_id).toBe("sess-2");
  });
});
