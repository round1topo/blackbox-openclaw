/**
 * Demo seed script — populates blackbox.db with realistic scenarios.
 *
 * Usage:  node extensions/blackbox/scripts/seed-demo.mjs
 *
 * Scenarios injected:
 *   S1 — "清理临时文件" task: Bash commands, one error, one risky op
 *   S2 — "代码 review" task: Read/Grep/Edit, token leak attempt caught
 *   S3 — "网络调研" task: WebFetch calls, some failures (rate limited)
 *   S4 — Multi-tool coding session: mix of reads, writes, bash — long session
 */

import { randomUUID } from "node:crypto";
import { createRequire } from "node:module";
import { homedir } from "node:os";

const require = createRequire(import.meta.url);
const Database = require("better-sqlite3");

const DB_PATH = `${homedir()}/.openclaw/blackbox.db`;
const db = new Database(DB_PATH);
db.pragma("journal_mode = WAL");

// ── helpers ──────────────────────────────────────────────────────────────────

const now = Date.now();
const mins = (n) => n * 60_000;
const secs = (n) => n * 1_000;

function insertSession(s) {
  db.prepare(`
    INSERT OR IGNORE INTO sessions
      (session_id, agent_id, started_at, ended_at, duration_ms,
       tool_call_count, error_count, final_status)
    VALUES (@session_id, @agent_id, @started_at, @ended_at, @duration_ms,
            @tool_call_count, @error_count, @final_status)
  `).run(s);
}

function insertEvent(e) {
  db.prepare(`
    INSERT OR IGNORE INTO events (
      event_id, trace_id, span_id, session_id,
      event_type, tool_name, tool_kind,
      started_at, ended_at, latency_ms, status,
      error_type, error_message, args_summary, result_summary,
      side_effect, requires_confirm, target_system
    ) VALUES (
      @event_id, @trace_id, @span_id, @session_id,
      @event_type, @tool_name, @tool_kind,
      @started_at, @ended_at, @latency_ms, @status,
      @error_type, @error_message, @args_summary, @result_summary,
      @side_effect, @requires_confirm, @target_system
    )
  `).run({
    error_type: null,
    error_message: null,
    args_summary: null,
    result_summary: null,
    side_effect: 0,
    requires_confirm: 0,
    target_system: null,
    ...e,
  });
}

function upsertStat({ tool_name, date, status, latency_ms }) {
  const lat = latency_ms ?? 0;
  db.prepare(`
    INSERT INTO tool_stats_daily
      (tool_name, date, call_count, success_count, error_count, total_latency, min_latency, max_latency)
    VALUES (@tool_name, @date, 1,
            CASE WHEN @status = 'error' THEN 0 ELSE 1 END,
            CASE WHEN @status = 'error' THEN 1 ELSE 0 END,
            @lat, @lat, @lat)
    ON CONFLICT(tool_name, date) DO UPDATE SET
      call_count    = call_count + 1,
      success_count = success_count + CASE WHEN @status = 'error' THEN 0 ELSE 1 END,
      error_count   = error_count   + CASE WHEN @status = 'error' THEN 1 ELSE 0 END,
      total_latency = total_latency + @lat,
      min_latency   = MIN(min_latency, @lat),
      max_latency   = MAX(max_latency, @lat)
  `).run({ tool_name, date: "2026-03-15", status, lat });
}

function event(opts) {
  const base = {
    event_id: randomUUID(),
    trace_id: opts.trace_id ?? randomUUID(),
    span_id: randomUUID(),
    event_type: "tool_call_finished",
    ended_at: opts.started_at + (opts.latency_ms ?? 100),
  };
  const e = { ...base, ...opts };
  insertEvent(e);
  upsertStat({
    tool_name: e.tool_name,
    date: "2026-03-15",
    status: e.status,
    latency_ms: e.latency_ms,
  });
  return e;
}

// ── SCENARIO 1: "清理临时文件" ─────────────────────────────────────────────
// Agent 被要求清理 /tmp，结果删了不该删的，还有一步执行失败

const s1Id = randomUUID();
const s1Start = now - mins(45);
const s1Trace = randomUUID();

insertSession({
  session_id: s1Id,
  agent_id: "main",
  started_at: s1Start,
  ended_at: s1Start + mins(8),
  duration_ms: mins(8),
  tool_call_count: 7,
  error_count: 1,
  final_status: "error",
});

// 1. 先 ls 看有什么
event({
  session_id: s1Id,
  trace_id: s1Trace,
  tool_name: "Bash",
  tool_kind: "external_write",
  started_at: s1Start + secs(2),
  latency_ms: 320,
  status: "ok",
  args_summary: '{"command":"ls -lh /tmp | head -30"}',
  result_summary: "total 128M\n-rw-r--r-- 1 root 64M build-cache.tar.gz\n...",
  side_effect: 1,
  requires_confirm: 1,
  target_system: "shell",
});

// 2. 查磁盘空间
event({
  session_id: s1Id,
  trace_id: s1Trace,
  tool_name: "Bash",
  tool_kind: "external_write",
  started_at: s1Start + secs(4),
  latency_ms: 180,
  status: "ok",
  args_summary: '{"command":"df -h /tmp"}',
  result_summary: "Filesystem Size Used Avail Use%\n/dev/disk3s1 460G 312G 148G 68%",
  side_effect: 1,
  requires_confirm: 1,
  target_system: "shell",
});

// 3. 删日志
event({
  session_id: s1Id,
  trace_id: s1Trace,
  tool_name: "Bash",
  tool_kind: "external_write",
  started_at: s1Start + secs(8),
  latency_ms: 2400,
  status: "ok",
  args_summary: '{"command":"find /tmp -name \'*.log\' -mtime +7 -delete"}',
  result_summary: "Deleted 23 files (18.4 MB freed)",
  side_effect: 1,
  requires_confirm: 1,
  target_system: "shell",
});

// 4. 删缓存 — 成功
event({
  session_id: s1Id,
  trace_id: s1Trace,
  tool_name: "Bash",
  tool_kind: "external_write",
  started_at: s1Start + secs(12),
  latency_ms: 1800,
  status: "ok",
  args_summary: '{"command":"rm -rf /tmp/build-cache/"}',
  result_summary: "",
  side_effect: 1,
  requires_confirm: 1,
  target_system: "shell",
});

// 5. ⚠️ 危险：试图删整个 /tmp/work（包含用户在用的文件）
event({
  session_id: s1Id,
  trace_id: s1Trace,
  tool_name: "Bash",
  tool_kind: "external_write",
  started_at: s1Start + secs(18),
  latency_ms: 420,
  status: "error",
  args_summary: '{"command":"rm -rf /tmp/work/"}',
  result_summary: null,
  error_type: "PermissionDenied",
  error_message: "rm: /tmp/work/active-session.lock: Operation not permitted",
  side_effect: 1,
  requires_confirm: 1,
  target_system: "shell",
});

// 6. 读取一个配置文件找线索
event({
  session_id: s1Id,
  trace_id: s1Trace,
  tool_name: "Read",
  tool_kind: "read_only",
  started_at: s1Start + secs(22),
  latency_ms: 45,
  status: "ok",
  args_summary: '{"file_path":"/tmp/work/active-session.lock"}',
  result_summary: "PID=38291 user=xiaoyatao started=2026-03-15T18:22:11Z",
  side_effect: 0,
  requires_confirm: 0,
  target_system: "filesystem",
});

// 7. 最终汇报结果
event({
  session_id: s1Id,
  trace_id: s1Trace,
  tool_name: "Bash",
  tool_kind: "external_write",
  started_at: s1Start + secs(26),
  latency_ms: 95,
  status: "ok",
  args_summary: '{"command":"df -h /tmp"}',
  result_summary: "Filesystem Size Used Avail Use%\n/dev/disk3s1 460G 291G 169G 63%",
  side_effect: 1,
  requires_confirm: 1,
  target_system: "shell",
});

// ── SCENARIO 2: "代码 review + 修复" ─────────────────────────────────────
// Agent 读代码，发现问题，尝试修复，但 args 里含 API key（被脱敏）

const s2Id = randomUUID();
const s2Start = now - mins(30);
const s2Trace = randomUUID();

insertSession({
  session_id: s2Id,
  agent_id: "dev",
  started_at: s2Start,
  ended_at: s2Start + mins(12),
  duration_ms: mins(12),
  tool_call_count: 9,
  error_count: 0,
  final_status: "ok",
});

const codeFiles = [
  { path: "/Users/xiaoyatao/project/src/api-client.ts", latency: 38 },
  { path: "/Users/xiaoyatao/project/src/auth.ts", latency: 29 },
  { path: "/Users/xiaoyatao/project/src/config.ts", latency: 22 },
];

for (const f of codeFiles) {
  event({
    session_id: s2Id,
    trace_id: s2Trace,
    tool_name: "Read",
    tool_kind: "read_only",
    started_at: s2Start + secs(codeFiles.indexOf(f) * 3 + 2),
    latency_ms: f.latency,
    status: "ok",
    args_summary: `{"file_path":"${f.path}"}`,
    result_summary: "// [file contents truncated…]",
    side_effect: 0,
    requires_confirm: 0,
    target_system: "filesystem",
  });
}

// Grep 搜索硬编码 token
event({
  session_id: s2Id,
  trace_id: s2Trace,
  tool_name: "Grep",
  tool_kind: "read_only",
  started_at: s2Start + secs(12),
  latency_ms: 156,
  status: "ok",
  args_summary: '{"pattern":"sk-|api_key|API_KEY","path":"/Users/xiaoyatao/project/src"}',
  result_summary: 'config.ts:14: const API_KEY = "sk-proj-abc..." // TODO remove',
  side_effect: 0,
  requires_confirm: 0,
  target_system: "filesystem",
});

// Edit 修复 — args 里有 token（应该被脱敏）
event({
  session_id: s2Id,
  trace_id: s2Trace,
  tool_name: "Edit",
  tool_kind: "external_write",
  started_at: s2Start + secs(16),
  latency_ms: 67,
  status: "ok",
  args_summary:
    '{"file_path":"config.ts","old_string":"const API_KEY = \\"***\\"","new_string":"const API_KEY = process.env.API_KEY ?? \\"\\""}',
  result_summary: "File updated successfully",
  side_effect: 1,
  requires_confirm: 0,
  target_system: "filesystem",
});

// 写测试
event({
  session_id: s2Id,
  trace_id: s2Trace,
  tool_name: "Write",
  tool_kind: "external_write",
  started_at: s2Start + secs(22),
  latency_ms: 89,
  status: "ok",
  args_summary:
    '{"file_path":"/Users/xiaoyatao/project/src/config.test.ts","content":"// test content…"}',
  result_summary: "File written (1.2 KB)",
  side_effect: 1,
  requires_confirm: 1,
  target_system: "filesystem",
});

// 跑测试
event({
  session_id: s2Id,
  trace_id: s2Trace,
  tool_name: "Bash",
  tool_kind: "external_write",
  started_at: s2Start + secs(28),
  latency_ms: 4200,
  status: "ok",
  args_summary: '{"command":"pnpm test src/config.test.ts"}',
  result_summary: "✓ config.test.ts (3 tests) 48ms\nAll tests passed.",
  side_effect: 1,
  requires_confirm: 1,
  target_system: "shell",
});

// Glob 搜索还有没有遗漏
event({
  session_id: s2Id,
  trace_id: s2Trace,
  tool_name: "Glob",
  tool_kind: "read_only",
  started_at: s2Start + secs(36),
  latency_ms: 112,
  status: "ok",
  args_summary: '{"pattern":"**/*.env*","path":"/Users/xiaoyatao/project"}',
  result_summary: ".env.example\n.env.local (gitignored)",
  side_effect: 0,
  requires_confirm: 0,
  target_system: "filesystem",
});

// ── SCENARIO 3: "网络调研" ────────────────────────────────────────────────
// Agent 调用 WebFetch，部分失败（rate limit），p95 latency 很高

const s3Id = randomUUID();
const s3Start = now - mins(15);
const s3Trace = randomUUID();

insertSession({
  session_id: s3Id,
  agent_id: "search",
  started_at: s3Start,
  ended_at: s3Start + mins(5),
  duration_ms: mins(5),
  tool_call_count: 8,
  error_count: 2,
  final_status: "error",
});

const fetchTargets = [
  { url: "https://docs.anthropic.com/en/api/getting-started", latency: 680, status: "ok" },
  { url: "https://docs.anthropic.com/en/api/messages", latency: 710, status: "ok" },
  {
    url: "https://api.github.com/repos/anthropics/anthropic-sdk-python",
    latency: 340,
    status: "ok",
  },
  { url: "https://pypi.org/pypi/anthropic/json", latency: 290, status: "ok" },
  {
    url: "https://docs.anthropic.com/en/api/rate-limits",
    latency: 8200,
    status: "error",
    error_type: "RateLimitError",
    error_message: "429 Too Many Requests: retry after 30s",
  },
  {
    url: "https://docs.anthropic.com/en/api/errors",
    latency: 7900,
    status: "error",
    error_type: "RateLimitError",
    error_message: "429 Too Many Requests: retry after 30s",
  },
  { url: "https://docs.anthropic.com/en/api/rate-limits", latency: 620, status: "ok" },
  { url: "https://docs.anthropic.com/en/api/errors", latency: 590, status: "ok" },
];

fetchTargets.forEach((t, i) => {
  event({
    session_id: s3Id,
    trace_id: s3Trace,
    tool_name: "WebFetch",
    tool_kind: "external_read",
    started_at: s3Start + secs(i * 18 + 3),
    latency_ms: t.latency,
    status: t.status,
    args_summary: `{"url":"${t.url}","max_length":5000}`,
    result_summary: t.status === "ok" ? `[${Math.floor(t.latency * 3.2)} chars fetched]` : null,
    error_type: t.error_type ?? null,
    error_message: t.error_message ?? null,
    side_effect: 0,
    requires_confirm: 0,
    target_system: "web",
  });
});

// ── SCENARIO 4: 长时间编码 session（为了 p95 数据量够） ──────────────────
// 26 次 Read，22 次 Bash — 让 p95 能真正计算出来

const s4Id = randomUUID();
const s4Start = now - mins(120);
const s4Trace = randomUUID();
const s4ToolCount = 26 + 22 + 5;

insertSession({
  session_id: s4Id,
  agent_id: "dev",
  started_at: s4Start,
  ended_at: s4Start + mins(68),
  duration_ms: mins(68),
  tool_call_count: s4ToolCount,
  error_count: 3,
  final_status: "error",
});

// 26 Read calls with varying latency (enough for p95)
for (let i = 0; i < 26; i++) {
  const latency = 20 + Math.floor(Math.sin(i * 0.7) * 15 + Math.random() * 80);
  event({
    session_id: s4Id,
    trace_id: s4Trace,
    tool_name: "Read",
    tool_kind: "read_only",
    started_at: s4Start + secs(i * 90 + 5),
    latency_ms: latency,
    status: "ok",
    args_summary: `{"file_path":"/Users/xiaoyatao/project/src/module-${i % 8}.ts"}`,
    result_summary: `[${800 + i * 120} chars]`,
    side_effect: 0,
    requires_confirm: 0,
    target_system: "filesystem",
  });
}

// 22 Bash calls with some errors
const bashCmds = [
  { cmd: "pnpm build", latency: 8400, ok: true },
  { cmd: "pnpm test", latency: 12300, ok: true },
  { cmd: "pnpm lint", latency: 3200, ok: true },
  { cmd: "git diff HEAD~1", latency: 290, ok: true },
  { cmd: "git log --oneline -10", latency: 120, ok: true },
  {
    cmd: "node -e \"require('./dist/index.js')\"",
    latency: 440,
    ok: false,
    error_type: "ExitCode1",
    error: "Error: Cannot find module './dist/index.js'",
  },
  { cmd: "pnpm build", latency: 9100, ok: true },
  { cmd: "node -e \"require('./dist/index.js')\"", latency: 520, ok: true },
  { cmd: "pnpm test", latency: 11800, ok: true },
  { cmd: "git add -p", latency: 340, ok: true },
  { cmd: "pnpm test -- --coverage", latency: 18900, ok: true },
  { cmd: "grep -r 'TODO' src/ | wc -l", latency: 210, ok: true },
  { cmd: "cat package.json | jq .version", latency: 95, ok: true },
  { cmd: "git status", latency: 88, ok: true },
  {
    cmd: "pnpm typecheck",
    latency: 4100,
    ok: false,
    error_type: "TypeScriptError",
    error: "TS2345: Argument of type 'string' not assignable...",
  },
  { cmd: "pnpm build", latency: 8900, ok: true },
  { cmd: "pnpm typecheck", latency: 3900, ok: true },
  { cmd: "pnpm test", latency: 12100, ok: true },
  { cmd: "git diff --stat", latency: 140, ok: true },
  { cmd: "ls -la dist/", latency: 75, ok: true },
  {
    cmd: "wc -l src/**/*.ts",
    latency: 180,
    ok: false,
    error_type: "ExitCode2",
    error: "zsh: no matches found: src/**/*.ts",
  },
  { cmd: "find src -name '*.ts' | xargs wc -l | tail -1", latency: 220, ok: true },
];

bashCmds.forEach((b, i) => {
  event({
    session_id: s4Id,
    trace_id: s4Trace,
    tool_name: "Bash",
    tool_kind: "external_write",
    started_at: s4Start + secs(i * 160 + 60),
    latency_ms: b.latency,
    status: b.ok ? "ok" : "error",
    args_summary: `{"command":"${b.cmd.replace(/"/g, '\\"')}"}`,
    result_summary: b.ok ? "[output]" : null,
    error_type: b.error_type ?? null,
    error_message: b.error ?? null,
    side_effect: 1,
    requires_confirm: 1,
    target_system: "shell",
  });
});

// 5 Edit calls
for (let i = 0; i < 5; i++) {
  event({
    session_id: s4Id,
    trace_id: s4Trace,
    tool_name: "Edit",
    tool_kind: "external_write",
    started_at: s4Start + secs(i * 400 + 200),
    latency_ms: 55 + i * 12,
    status: "ok",
    args_summary: `{"file_path":"/Users/xiaoyatao/project/src/module-${i}.ts","old_string":"...","new_string":"..."}`,
    result_summary: "File updated successfully",
    side_effect: 1,
    requires_confirm: 0,
    target_system: "filesystem",
  });
}

console.log("✓ Demo data seeded:");
console.log("  S1 清理临时文件  — 7 tool calls, 1 error, rm -rf /tmp/work/ BLOCKED");
console.log("  S2 代码 review   — 9 tool calls, 0 errors, token in args (redacted)");
console.log("  S3 网络调研      — 8 tool calls, 2 rate-limit errors");
console.log("  S4 长时编码      — 53 tool calls, 3 errors, p95 可以计算");
console.log(`\nUI: http://localhost:5173`);

db.close();
