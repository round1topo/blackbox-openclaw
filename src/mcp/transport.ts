import { homedir } from "node:os";
import { resolve } from "node:path";
/**
 * MCP stdio transport entry point.
 *
 * This module is compiled separately and registered in ~/.claude/mcp.json:
 *
 *   {
 *     "blackbox": {
 *       "command": "node",
 *       "args": ["dist/mcp-server.js", "--db", "~/.openclaw/blackbox.db"]
 *     }
 *   }
 *
 * It opens the SQLite database in READ-ONLY mode (never writes) and
 * serves the 4 MCP tools over stdio.
 */
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { openReadOnlyDb } from "../db/connection.js";
import { createMcpServer } from "./server.js";

function resolveDbPath(): string {
  const idx = process.argv.indexOf("--db");
  if (idx !== -1 && process.argv[idx + 1]) {
    const raw = process.argv[idx + 1];
    return raw.startsWith("~/") ? raw.replace(/^~\//, homedir() + "/") : raw;
  }
  return resolve(homedir(), ".openclaw", "blackbox.db");
}

async function main(): Promise<void> {
  const dbPath = resolveDbPath();
  const db = openReadOnlyDb(dbPath);
  const server = createMcpServer(db);
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch((err: unknown) => {
  process.stderr.write(`[blackbox-mcp] fatal: ${String(err)}\n`);
  process.exit(1);
});
