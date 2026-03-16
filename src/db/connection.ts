import Database from "better-sqlite3";
import { applySchema } from "./schema.js";

export type BlackboxDb = Database.Database;

/**
 * Opens (or creates) the SQLite database in WAL mode.
 * WAL enables concurrent readers even while the plugin is writing.
 */
export function openDb(dbPath: string): BlackboxDb {
  const db = new Database(dbPath);
  db.pragma("journal_mode = WAL");
  db.pragma("synchronous = NORMAL");
  db.pragma("foreign_keys = ON");
  db.pragma("busy_timeout = 5000");
  applySchema(db);
  return db;
}

/**
 * Opens a read-only snapshot of the database (used by MCP sub-process).
 */
export function openReadOnlyDb(dbPath: string): BlackboxDb {
  const db = new Database(dbPath, { readonly: true });
  db.pragma("busy_timeout = 5000");
  return db;
}
