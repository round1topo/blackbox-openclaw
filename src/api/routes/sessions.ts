import type Database from "better-sqlite3";
import type { Router } from "express";
import { Router as createRouter } from "express";
import { getEventsBySession } from "../../db/events.js";
import { listSessions, getSession } from "../../db/sessions.js";

export function sessionsRouter(db: Database.Database): Router {
  const router = createRouter();

  // GET /api/sessions — list recent sessions
  router.get("/", (_req, res) => {
    const limit = 50;
    const rows = listSessions(db, limit);
    res.json({ sessions: rows, total: rows.length });
  });

  // GET /api/sessions/:id — single session with event timeline
  router.get("/:id", (req, res) => {
    const session = getSession(db, req.params.id);
    if (!session) {
      res.status(404).json({ error: "Session not found" });
      return;
    }
    const events = getEventsBySession(db, req.params.id);
    res.json({ session, events });
  });

  return router;
}
