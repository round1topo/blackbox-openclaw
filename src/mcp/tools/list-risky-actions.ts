import type Database from "better-sqlite3";
import { getRiskyEvents } from "../../db/events.js";
import type { EventRow } from "../../db/events.js";

export type RiskyActionsResult = {
  events: EventRow[];
  total: number;
};

export type RiskyActionsInput = {
  session_id?: string;
  limit?: number;
};

export function listRiskyActions(
  db: Database.Database,
  input: RiskyActionsInput,
): RiskyActionsResult {
  const events = getRiskyEvents(db, {
    sessionId: input.session_id,
    limit: input.limit ?? 200,
  });
  return { events, total: events.length };
}
