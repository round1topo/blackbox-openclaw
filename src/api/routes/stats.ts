import type Database from "better-sqlite3";
import type { Router } from "express";
import { Router as createRouter } from "express";
import { getToolStats } from "../../db/tool-stats.js";
import { getToolHealth } from "../mcp-bridge.js";
import { getErrorSummary } from "../mcp-bridge.js";

export function statsRouter(db: Database.Database): Router {
  const router = createRouter();

  // GET /api/stats/tools — raw daily aggregates
  router.get("/tools", (req, res) => {
    const date = typeof req.query.date === "string" ? req.query.date : undefined;
    const rows = getToolStats(db, date);
    res.json({ stats: rows });
  });

  // GET /api/stats/health — computed health metrics (same as MCP tool)
  router.get("/health", (req, res) => {
    const since = typeof req.query.since === "string" ? req.query.since : undefined;
    const result = getToolHealth(db, { since });
    res.json(result);
  });

  // GET /api/stats/errors — error summary (same as MCP tool)
  router.get("/errors", (req, res) => {
    const since = typeof req.query.since === "string" ? req.query.since : undefined;
    const parsedLimit = parseInt(req.query.limit as string, 10);
    const limit = Number.isFinite(parsedLimit) && parsedLimit > 0 ? parsedLimit : 100;
    const result = getErrorSummary(db, { since, limit });
    res.json(result);
  });

  return router;
}
