import type { OpenClawPluginApi } from "openclaw/plugin-sdk/core";
import { emptyPluginConfigSchema } from "openclaw/plugin-sdk/core";
import { normalizeAfterToolCall, normalizeSessionStart } from "./src/collector/normalizer.js";
import { writeEvent } from "./src/collector/writer.js";
import { insertSession, updateSessionEnd } from "./src/db/sessions.js";
import { createBlackboxService } from "./src/service.js";
import type { BlackboxDbRef } from "./src/service.js";
import { tagRisk } from "./src/tagger/risk-tagger.js";

type BlackboxPluginConfig = {
  apiPort?: number;
};

const plugin = {
  id: "blackbox",
  name: "Blackbox",
  description:
    "Observability plugin — records every tool call to SQLite and " +
    "exposes session timelines, risk audits, and health metrics via MCP and REST.",
  configSchema: emptyPluginConfigSchema(),

  register(api: OpenClawPluginApi) {
    const cfg = (api.pluginConfig ?? {}) as BlackboxPluginConfig;

    // Shared mutable ref — populated by service.start(), consumed by hooks
    const dbRef: BlackboxDbRef = { db: null };

    // Per-session counters (session_id → counters)
    const sessionCounters = new Map<string, { tool_count: number; error_count: number }>();

    api.registerService(createBlackboxService(dbRef, cfg));

    // ── session_start ──────────────────────────────────────────────────
    api.on("session_start", (event, hookCtx) => {
      if (!dbRef.db) return;
      const agentId = hookCtx.agentId ?? "unknown";
      const sessionId = event.sessionId;

      sessionCounters.set(sessionId, { tool_count: 0, error_count: 0 });

      insertSession(dbRef.db, {
        session_id: sessionId,
        agent_id: agentId,
        started_at: Date.now(),
      });

      const normalized = normalizeSessionStart({ sessionId, agentId });
      writeEvent(dbRef.db, normalized);
    });

    // ── session_end ────────────────────────────────────────────────────
    api.on("session_end", (event, _hookCtx) => {
      if (!dbRef.db) return;
      const sessionId = event.sessionId;
      // Skip if agent_end already closed this session (e.g. error path)
      if (!sessionCounters.has(sessionId)) return;

      const counters = sessionCounters.get(sessionId);
      const errorCount = counters?.error_count ?? 0;

      try {
        updateSessionEnd(dbRef.db, {
          session_id: sessionId,
          ended_at: Date.now(),
          duration_ms: event.durationMs ?? 0,
          tool_call_count: counters?.tool_count ?? 0,
          error_count: errorCount,
          // Mark as error if any tool calls failed during the session
          final_status: errorCount > 0 ? "error" : "ok",
        });
      } catch (err) {
        api.logger.error(`[blackbox] session_end update failed: ${String(err)}`);
      }

      sessionCounters.delete(sessionId);
    });

    // ── after_tool_call ────────────────────────────────────────────────
    api.on("after_tool_call", (event, hookCtx) => {
      if (!dbRef.db) return;
      const sessionId = hookCtx.sessionId ?? "unknown";
      const tags = tagRisk(event.toolName);
      const status: "ok" | "error" | "blocked" = event.error ? "error" : "ok";

      // CRITICAL fix: immutable merge — never mutate the returned NormalizedEvent
      const normalizedWithTags = {
        ...normalizeAfterToolCall({
          sessionId,
          agentId: hookCtx.agentId ?? "unknown",
          toolName: event.toolName,
          params: event.params,
          result: event.result,
          durationMs: event.durationMs,
          status,
          errorType: event.error ? "ToolError" : undefined,
          errorMessage: event.error,
          toolCallId: hookCtx.toolCallId,
          runId: hookCtx.runId,
        }),
        tool_kind: tags.tool_kind,
        side_effect: tags.side_effect,
        requires_confirmation: tags.requires_confirmation,
        target_system: tags.target_system,
      };

      try {
        writeEvent(dbRef.db, normalizedWithTags);
      } catch (err) {
        api.logger.error(`[blackbox] writeEvent failed: ${String(err)}`);
      }

      // CRITICAL fix: immutable counter update — never mutate the Map entry
      const counters = sessionCounters.get(sessionId);
      if (counters) {
        sessionCounters.set(sessionId, {
          tool_count: counters.tool_count + 1,
          error_count: counters.error_count + (status === "error" ? 1 : 0),
        });
      }
    });

    // ── agent_end ──────────────────────────────────────────────────────
    api.on("agent_end", (event, hookCtx) => {
      if (!dbRef.db) return;
      // Record final_status=error when the agent fails.
      // Guard: only act when this session hasn't been closed by session_end yet.
      const sessionId = hookCtx.sessionKey ?? hookCtx.sessionId;
      if (!sessionId || !sessionCounters.has(sessionId)) return;

      if (!event.success) {
        const counters = sessionCounters.get(sessionId);
        try {
          updateSessionEnd(dbRef.db, {
            session_id: sessionId,
            ended_at: Date.now(),
            duration_ms: event.durationMs ?? 0,
            tool_call_count: counters?.tool_count ?? 0,
            error_count: (counters?.error_count ?? 0) + 1,
            final_status: "error",
          });
        } catch (err) {
          api.logger.error(`[blackbox] agent_end update failed: ${String(err)}`);
        }
        sessionCounters.delete(sessionId);
      }
    });
  },
};

export default plugin;
