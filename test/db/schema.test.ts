import Database from "better-sqlite3";
import { describe, it, expect } from "vitest";
import { applySchema } from "../../src/db/schema.js";

describe("applySchema", () => {
  it("creates all three tables in a fresh in-memory DB", () => {
    const db = new Database(":memory:");
    applySchema(db);

    const tables = db
      .prepare(`SELECT name FROM sqlite_master WHERE type='table' ORDER BY name`)
      .all() as { name: string }[];
    const names = tables.map((t) => t.name);

    expect(names).toContain("sessions");
    expect(names).toContain("events");
    expect(names).toContain("tool_stats_daily");
  });

  it("is idempotent — calling twice does not throw", () => {
    const db = new Database(":memory:");
    expect(() => {
      applySchema(db);
      applySchema(db);
    }).not.toThrow();
  });

  it("creates indexes on events table", () => {
    const db = new Database(":memory:");
    applySchema(db);

    const indexes = db
      .prepare(`SELECT name FROM sqlite_master WHERE type='index' AND tbl_name='events'`)
      .all() as { name: string }[];

    expect(indexes.length).toBeGreaterThanOrEqual(3);
  });
});
