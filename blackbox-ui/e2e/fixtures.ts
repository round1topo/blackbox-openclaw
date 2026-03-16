/**
 * Shared fixture data for E2E tests.
 * All timestamps are fixed so assertions are deterministic.
 */

export const SESSION_ID = "abc12345-dead-beef-cafe-000000000001";
export const SESSION_ID_2 = "def67890-dead-beef-cafe-000000000002";

export const SESSIONS_RESPONSE = {
  sessions: [
    {
      session_id: SESSION_ID,
      agent_id: "agent-1",
      started_at: 1_700_000_000_000,
      ended_at: 1_700_000_060_000,
      duration_ms: 60_000,
      tool_call_count: 5,
      error_count: 1,
      final_status: "error",
    },
    {
      session_id: SESSION_ID_2,
      agent_id: "agent-1",
      started_at: 1_700_100_000_000,
      ended_at: 1_700_100_030_000,
      duration_ms: 30_000,
      tool_call_count: 2,
      error_count: 0,
      final_status: "ok",
    },
  ],
  total: 2,
};

export const SESSION_DETAIL_RESPONSE = {
  session: SESSIONS_RESPONSE.sessions[0],
  events: [
    {
      event_id: "evt-001",
      trace_id: "trace-1",
      span_id: "span-1",
      session_id: SESSION_ID,
      event_type: "tool_call_finished",
      tool_name: "Bash",
      tool_kind: "external_write",
      started_at: 1_700_000_001_000,
      ended_at: 1_700_000_002_000,
      latency_ms: 1000,
      status: "ok",
      error_type: null,
      error_message: null,
      args_summary: '{"command":"ls -la"}',
      result_summary: "total 12",
      side_effect: 1,
      requires_confirm: 1,
      target_system: "shell",
    },
    {
      event_id: "evt-002",
      trace_id: "trace-1",
      span_id: "span-2",
      session_id: SESSION_ID,
      event_type: "tool_call_finished",
      tool_name: "Read",
      tool_kind: "read_only",
      started_at: 1_700_000_003_000,
      ended_at: 1_700_000_003_050,
      latency_ms: 50,
      status: "error",
      error_type: "FileNotFound",
      error_message: "ENOENT: no such file or directory",
      args_summary: '{"file_path":"/tmp/missing.txt"}',
      result_summary: null,
      side_effect: 0,
      requires_confirm: 0,
      target_system: "filesystem",
    },
  ],
};

export const RISKY_EVENTS_RESPONSE = {
  events: [
    {
      event_id: "evt-001",
      trace_id: "trace-1",
      span_id: "span-1",
      session_id: SESSION_ID,
      event_type: "tool_call_finished",
      tool_name: "Bash",
      tool_kind: "external_write",
      started_at: 1_700_000_001_000,
      ended_at: 1_700_000_002_000,
      latency_ms: 1000,
      status: "ok",
      error_type: null,
      error_message: null,
      args_summary: '{"command":"rm -rf /tmp/old"}',
      result_summary: null,
      side_effect: 1,
      requires_confirm: 1,
      target_system: "shell",
    },
    {
      event_id: "evt-003",
      trace_id: "trace-2",
      span_id: "span-3",
      session_id: SESSION_ID_2,
      event_type: "tool_call_finished",
      tool_name: "Write",
      tool_kind: "external_write",
      started_at: 1_700_100_001_000,
      ended_at: 1_700_100_001_200,
      latency_ms: 200,
      status: "ok",
      error_type: null,
      error_message: null,
      args_summary: '{"file_path":"/tmp/out.txt"}',
      result_summary: null,
      side_effect: 1,
      requires_confirm: 0,
      target_system: "filesystem",
    },
  ],
  total: 2,
};

export const TOOL_HEALTH_RESPONSE = {
  tools: [
    {
      tool_name: "Bash",
      call_count: 2,
      success_count: 1,
      error_count: 1,
      success_rate: 50,
      avg_latency_ms: 500,
      p95_latency_ms: null,
      p95_insufficient_samples: true,
    },
    {
      tool_name: "Read",
      call_count: 40,
      success_count: 39,
      error_count: 1,
      success_rate: 97,
      avg_latency_ms: 28,
      p95_latency_ms: 72,
      p95_insufficient_samples: false,
    },
    {
      tool_name: "WebFetch",
      call_count: 25,
      success_count: 20,
      error_count: 5,
      success_rate: 80,
      avg_latency_ms: 340,
      p95_latency_ms: 890,
      p95_insufficient_samples: false,
    },
  ],
};

export const ERROR_SUMMARY_RESPONSE = {
  errors: [
    {
      tool_name: "WebFetch",
      error_type: "NetworkError",
      error_count: 5,
      last_seen_at: 1_700_000_000_000,
      sample_message: "ECONNREFUSED 127.0.0.1:8080",
    },
    {
      tool_name: "Read",
      error_type: "FileNotFound",
      error_count: 1,
      last_seen_at: 1_700_000_003_000,
      sample_message: "ENOENT: no such file or directory",
    },
  ],
};
