import type Database from "better-sqlite3";
import express from "express";
import { eventsRouter } from "./routes/events.js";
import { sessionsRouter } from "./routes/sessions.js";
import { statsRouter } from "./routes/stats.js";

export type ApiServer = {
  start: () => Promise<void>;
  stop: () => Promise<void>;
};

export function createApiServer(db: Database.Database, port: number): ApiServer {
  const app = express();
  app.use(express.json());

  // CORS for local UI development
  app.use((_req, res, next) => {
    res.setHeader("Access-Control-Allow-Origin", "http://localhost:5173");
    res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type");
    next();
  });

  app.use("/api/sessions", sessionsRouter(db));
  app.use("/api/events", eventsRouter(db));
  app.use("/api/stats", statsRouter(db));

  // Health probe
  app.get("/health", (_req, res) => {
    res.json({ ok: true });
  });

  let httpServer: ReturnType<typeof app.listen> | null = null;

  return {
    start(): Promise<void> {
      return new Promise((resolve, reject) => {
        httpServer = app.listen(port, "127.0.0.1", () => resolve());
        httpServer.once("error", reject);
      });
    },
    stop(): Promise<void> {
      return new Promise((resolve) => {
        if (!httpServer) {
          resolve();
          return;
        }
        httpServer.close(() => resolve());
        httpServer = null;
      });
    },
  };
}
