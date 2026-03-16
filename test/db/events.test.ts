import Database from "better-sqlite3";
import { describe, it, expect, beforeEach } from "vitest";
import { insertEvent, getEventsBySession } from "../../src/db/events.js";
import { applySchema } from "../../src/db/schema.js";
import { insertSession } from "../../src/db/sessions.js";

let db: ReturnType<typeof Database>;

beforeEach(() => {
  db = new Database(":memory:");
  applySchema(db);
  insertSession(db, {
    session_id: "sess-1",
    agent_id: "agent-x",
    started_at: 1_000_000,
  });
});

describe("insertEvent", () => {
  it("inserts a tool_call_finished event", () => {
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
    const events = getEventsBySession(db, "sess-1");
    expect(events).toHaveLength(1);
    expect(events[0].event_id).toBe("e1");
    expect(events[0].tool_name).toBe("Bash");
    expect(events[0].side_effect).toBe(1);
  });
});

describe("getEventsBySession", () => {
  it("returns events sorted by started_at asc", () => {
    insertEvent(db, {
      event_id: "e2",
      trace_id: "t1",
      span_id: "sp2",
      session_id: "sess-1",
      event_type: "tool_call_finished",
      started_at: 1_000_300,
    });
    insertEvent(db, {
      event_id: "e3",
      trace_id: "t1",
      span_id: "sp3",
      session_id: "sess-1",
      event_type: "tool_call_finished",
      started_at: 1_000_100,
    });
    const events = getEventsBySession(db, "sess-1");
    expect(events[0].event_id).toBe("e3");
    expect(events[1].event_id).toBe("e2");
  });

  it("returns empty array for unknown session", () => {
    expect(getEventsBySession(db, "no-such")).toHaveLength(0);
  });
});
