import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type Database from "better-sqlite3";
import { z } from "zod";
import { getErrorSummary } from "./tools/get-error-summary.js";
import { getSessionTimeline } from "./tools/get-session-timeline.js";
import { getToolHealth } from "./tools/get-tool-health.js";
import { listRiskyActions } from "./tools/list-risky-actions.js";

export function createMcpServer(db: Database.Database): McpServer {
  const server = new McpServer({
    name: "blackbox",
    version: "1.0.0",
  });

  server.tool(
    "get_session_timeline",
    "Get the full event timeline for a specific session",
    {
      session_id: z.string().describe("The session ID to inspect"),
      limit: z
        .number()
        .int()
        .positive()
        .optional()
        .describe("Maximum number of events to return (default 500)"),
    },
    async (input) => {
      const result = getSessionTimeline(db, input);
      return {
        content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
      };
    },
  );

  server.tool(
    "list_risky_actions",
    "List tool calls flagged as side-effect or requires-confirmation",
    {
      session_id: z.string().optional().describe("Filter by session ID (omit for all sessions)"),
      limit: z.number().int().positive().optional().describe("Max results (default 200)"),
    },
    async (input) => {
      const result = listRiskyActions(db, input);
      return {
        content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
      };
    },
  );

  server.tool(
    "get_tool_health",
    "Show per-tool health metrics: call count, success rate, avg/P95 latency",
    {
      since: z.string().optional().describe("ISO date string to filter from (e.g. '2026-03-01')"),
    },
    async (input) => {
      const result = getToolHealth(db, input);
      return {
        content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
      };
    },
  );

  server.tool(
    "get_error_summary",
    "Summarise tool errors grouped by tool name and error type",
    {
      since: z.string().optional().describe("ISO date string to filter from (e.g. '2026-03-01')"),
      limit: z
        .number()
        .int()
        .positive()
        .optional()
        .describe("Max error groups to return (default 100)"),
    },
    async (input) => {
      const result = getErrorSummary(db, input);
      return {
        content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
      };
    },
  );

  return server;
}
