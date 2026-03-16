import type Database from "better-sqlite3";
import { getEventsBySession } from "../../db/events.js";
import type { EventRow } from "../../db/events.js";
import { getSession } from "../../db/sessions.js";
import type { SessionRow } from "../../db/sessions.js";

export type SessionTimelineResult = {
  session: SessionRow | null;
  events: EventRow[];
};

export type SessionTimelineInput = {
  session_id: string;
  limit?: number;
};

export function getSessionTimeline(
  db: Database.Database,
  input: SessionTimelineInput,
): SessionTimelineResult {
  const session = getSession(db, input.session_id);
  const events = getEventsBySession(db, input.session_id, input.limit ?? 500);
  return { session, events };
}
