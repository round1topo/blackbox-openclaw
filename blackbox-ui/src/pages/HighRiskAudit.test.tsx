import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, it, expect, vi, beforeEach } from "vitest";
import * as client from "../api/client.js";
import type { EventRow } from "../types/api.js";
import { HighRiskAudit } from "./HighRiskAudit.js";

vi.mock("../api/client.js");

function wrapper(ui: React.ReactElement) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return (
    <QueryClientProvider client={qc}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>
  );
}

const riskyEvent: EventRow = {
  event_id: "evt-001",
  trace_id: "trace-1",
  span_id: "span-1",
  session_id: "sess-abc",
  event_type: "tool_call_finished",
  tool_name: "Bash",
  tool_kind: "external_write",
  started_at: 1_700_000_000_000,
  ended_at: 1_700_000_001_000,
  latency_ms: 1000,
  status: "ok",
  error_type: null,
  error_message: null,
  args_summary: '{"command":"rm -rf /tmp/test"}',
  result_summary: null,
  side_effect: 1,
  requires_confirm: 1,
  target_system: "shell",
};

describe("HighRiskAudit", () => {
  beforeEach(() => {
    vi.mocked(client.fetchRiskyEvents).mockResolvedValue({
      events: [riskyEvent],
      total: 1,
    });
  });

  it("renders risky event row", async () => {
    render(wrapper(<HighRiskAudit />));
    await waitFor(() => {
      expect(screen.getByText("Bash")).toBeInTheDocument();
    });
  });

  it("shows SIDE-EFFECT and CONFIRM badges", async () => {
    render(wrapper(<HighRiskAudit />));
    await waitFor(() => {
      expect(screen.getByText("SIDE-EFFECT")).toBeInTheDocument();
      expect(screen.getByText("CONFIRM")).toBeInTheDocument();
    });
  });

  it("shows empty state when no events", async () => {
    vi.mocked(client.fetchRiskyEvents).mockResolvedValue({ events: [], total: 0 });
    render(wrapper(<HighRiskAudit />));
    await waitFor(() => {
      expect(screen.getByText("No high-risk events found.")).toBeInTheDocument();
    });
  });
});
