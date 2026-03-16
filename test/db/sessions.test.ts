import Database from "better-sqlite3";
import { describe, it, expect, beforeEach } from "vitest";
import { applySchema } from "../../src/db/schema.js";
import {
  insertSession,
  updateSessionEnd,
  getSession,
  listSessions,
} from "../../src/db/sessions.js";

let db: ReturnType<typeof Database>;

beforeEach(() => {
  db = new Database(":memory:");
  applySchema(db);
});

describe("insertSession", () => {
  it("inserts a new session row", () => {
    insertSession(db, {
      session_id: "s1",
      agent_id: "agent-a",
      started_at: 1_000_000,
    });
    const row = getSession(db, "s1");
    expect(row).not.toBeNull();
    expect(row?.session_id).toBe("s1");
    expect(row?.agent_id).toBe("agent-a");
    expect(row?.tool_call_count).toBe(0);
  });
});

describe("updateSessionEnd", () => {
  it("updates ended_at, duration_ms and final_status", () => {
    insertSession(db, {
      session_id: "s2",
      agent_id: "agent-b",
      started_at: 1_000_000,
    });
    updateSessionEnd(db, {
      session_id: "s2",
      ended_at: 1_005_000,
      duration_ms: 5000,
      tool_call_count: 3,
      error_count: 1,
      final_status: "ok",
    });
    const row = getSession(db, "s2");
    expect(row?.ended_at).toBe(1_005_000);
    expect(row?.duration_ms).toBe(5000);
    expect(row?.tool_call_count).toBe(3);
    expect(row?.error_count).toBe(1);
    expect(row?.final_status).toBe("ok");
  });
});

describe("listSessions", () => {
  it("returns all sessions ordered by started_at desc", () => {
    insertSession(db, {
      session_id: "s3",
      agent_id: "a",
      started_at: 1_000,
    });
    insertSession(db, {
      session_id: "s4",
      agent_id: "a",
      started_at: 2_000,
    });
    const rows = listSessions(db, 10);
    expect(rows[0].session_id).toBe("s4");
    expect(rows[1].session_id).toBe("s3");
  });
});
