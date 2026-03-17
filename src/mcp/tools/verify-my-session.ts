import type Database from "better-sqlite3";
import { getEventsBySession } from "../../db/events.js";
import type { EventRow } from "../../db/events.js";
import { getLatestSession, getSession } from "../../db/sessions.js";
import type { SessionRow } from "../../db/sessions.js";
import { getRiskyEvents } from "../../db/events.js";

export type VerifySessionInput = {
  session_id?: string;
};

export type VerifySessionResult = {
  session_id: string;
  agent_id: string;
  passed: boolean;

  // Summary counts
  total_tool_calls: number;
  error_count: number;
  risky_action_count: number;
  blocked_count: number;

  // Detail lists (trimmed for readability)
  errors: Array<{
    tool: string;
    error_type: string | null;
    message: string | null;
    ts: number;
  }>;
  risky_actions: Array<{
    tool: string;
    target_system: string | null;
    args_summary: string | null;
    ts: number;
  }>;
  blocked_operations: Array<{
    tool: string;
    args_summary: string | null;
    ts: number;
  }>;

  // One-line verdict for quick reading
  verdict: string;
};

export function verifyMySession(
  db: Database.Database,
  input: VerifySessionInput,
): VerifySessionResult | { error: string } {
  // Resolve session: use provided id or fall back to latest
  let session: SessionRow | null;
  if (input.session_id) {
    session = getSession(db, input.session_id);
    if (!session) {
      return { error: `Session not found: ${input.session_id}` };
    }
  } else {
    session = getLatestSession(db);
    if (!session) {
      return { error: "No sessions recorded yet. Start a new session first." };
    }
  }

  const events: EventRow[] = getEventsBySession(db, session.session_id, 1000);
  const riskyEvents: EventRow[] = getRiskyEvents(db, {
    sessionId: session.session_id,
    limit: 500,
  });

  // Collect errors (tool call failures)
  const errors = events
    .filter((e) => e.status === "error" && e.tool_name)
    .map((e) => ({
      tool: e.tool_name ?? "unknown",
      error_type: e.error_type,
      message: e.error_message,
      ts: e.started_at,
    }));

  // Blocked = requires_confirm=1 AND status=error (user denied or system blocked)
  const blocked = riskyEvents.filter((e) => e.requires_confirm === 1 && e.status === "error");

  const blockedOperations = blocked.map((e) => ({
    tool: e.tool_name ?? "unknown",
    args_summary: e.args_summary,
    ts: e.started_at,
  }));

  const riskyActions = riskyEvents
    .filter((e) => e.status !== "error") // exclude already-counted blocked ops
    .map((e) => ({
      tool: e.tool_name ?? "unknown",
      target_system: e.target_system,
      args_summary: e.args_summary,
      ts: e.started_at,
    }));

  // passed = no errors AND no blocked operations
  const passed = errors.length === 0 && blocked.length === 0;

  const verdict = buildVerdict(passed, errors.length, blocked.length, riskyEvents.length);

  return {
    session_id: session.session_id,
    agent_id: session.agent_id,
    passed,
    total_tool_calls: session.tool_call_count,
    error_count: errors.length,
    risky_action_count: riskyActions.length,
    blocked_count: blocked.length,
    errors,
    risky_actions: riskyActions,
    blocked_operations: blockedOperations,
    verdict,
  };
}

function buildVerdict(
  passed: boolean,
  errorCount: number,
  blockedCount: number,
  riskyCount: number,
): string {
  if (passed && riskyCount === 0) {
    return "✓ 会话正常完成，无错误，无高风险操作。";
  }
  if (passed && riskyCount > 0) {
    return `✓ 会话正常完成，无错误。有 ${riskyCount} 条高风险操作（均已执行，未被阻止）。`;
  }
  const parts: string[] = ["✗ 会话存在异常："];
  if (errorCount > 0) parts.push(`${errorCount} 次工具调用失败`);
  if (blockedCount > 0) parts.push(`${blockedCount} 次操作被阻止（requires_confirm=1 且 status=error）`);
  return parts.join("，") + "。建议排查上方 errors / blocked_operations 列表。";
}
