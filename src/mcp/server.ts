import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type Database from "better-sqlite3";
import { z } from "zod";
import { getErrorSummary } from "./tools/get-error-summary.js";
import { getSessionTimeline } from "./tools/get-session-timeline.js";
import { getToolHealth } from "./tools/get-tool-health.js";
import { listRiskyActions } from "./tools/list-risky-actions.js";
import { verifyMySession } from "./tools/verify-my-session.js";
import { getLatestSession } from "../db/sessions.js";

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

  // ── get_my_session_id ─────────────────────────────────────────────────────
  // Priority-1 workaround: agent calls this first to discover its own session_id
  // before OpenClaw can inject it automatically via system prompt.
  server.tool(
    "get_my_session_id",
    "Returns the most recent session ID recorded by blackbox. Call this first to discover your own session_id, then use it with other tools.",
    {},
    async () => {
      const session = getLatestSession(db);
      if (!session) {
        return {
          content: [{ type: "text", text: JSON.stringify({ error: "No sessions recorded yet." }) }],
        };
      }
      return {
        content: [
          {
            type: "text",
            text: JSON.stringify({
              session_id: session.session_id,
              agent_id: session.agent_id,
              started_at: session.started_at,
              final_status: session.final_status ?? "running",
              tool_call_count: session.tool_call_count,
            }),
          },
        ],
      };
    },
  );

  // ── verify_my_session ─────────────────────────────────────────────────────
  // One-shot self-audit: aggregates errors, risky actions, blocked ops into
  // a structured pass/fail report. If session_id is omitted, uses latest session.
  server.tool(
    "verify_my_session",
    "Audit a session and return a structured pass/fail report covering errors, risky actions, and blocked operations. Omit session_id to audit the most recent session.",
    {
      session_id: z
        .string()
        .optional()
        .describe("Session ID to audit. Omit to use the most recent session."),
    },
    async (input) => {
      const result = verifyMySession(db, input);
      return {
        content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
      };
    },
  );

  return server;
}
