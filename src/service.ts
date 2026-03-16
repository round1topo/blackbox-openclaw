import { mkdirSync } from "node:fs";
import { join } from "node:path";
import type { OpenClawPluginService } from "openclaw/plugin-sdk/core";
import { createApiServer } from "./api/server.js";
import { openDb } from "./db/connection.js";
import type { BlackboxDb } from "./db/connection.js";

export type BlackboxApiConfig = {
  apiPort?: number;
};

/**
 * Shared mutable ref so hooks (registered in register()) can access the DB
 * once service.start() has been called.
 */
export type BlackboxDbRef = {
  db: BlackboxDb | null;
};

export function createBlackboxService(
  dbRef: BlackboxDbRef,
  cfg: BlackboxApiConfig,
): OpenClawPluginService {
  const port = cfg.apiPort ?? 4321;
  let apiServer: ReturnType<typeof createApiServer> | null = null;

  return {
    id: "blackbox",

    async start(ctx) {
      // stateDir is the plugin's persistent state directory managed by OpenClaw
      mkdirSync(ctx.stateDir, { recursive: true });
      const dbPath = join(ctx.stateDir, "blackbox.db");

      dbRef.db = openDb(dbPath);
      ctx.logger.info(`[blackbox] SQLite opened at ${dbPath}`);

      apiServer = createApiServer(dbRef.db, port);
      await apiServer.start();
      ctx.logger.info(`[blackbox] REST API on http://127.0.0.1:${port}`);
    },

    async stop(_ctx) {
      try {
        await apiServer?.stop();
      } finally {
        apiServer = null;
        dbRef.db?.close();
        dbRef.db = null;
      }
    },
  } satisfies OpenClawPluginService;
}
