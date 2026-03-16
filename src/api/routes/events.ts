import type Database from "better-sqlite3";
import type { Router } from "express";
import { Router as createRouter } from "express";
import { getRiskyEvents } from "../../db/events.js";

export function eventsRouter(db: Database.Database): Router {
  const router = createRouter();

  // GET /api/events/risky — list high-risk tool calls
  router.get("/risky", (req, res) => {
    const sessionId = typeof req.query.session_id === "string" ? req.query.session_id : undefined;
    const parsedLimit = parseInt(req.query.limit as string, 10);
    const limit = Number.isFinite(parsedLimit) && parsedLimit > 0 ? parsedLimit : 200;
    const events = getRiskyEvents(db, { sessionId, limit });
    res.json({ events, total: events.length });
  });

  return router;
}
