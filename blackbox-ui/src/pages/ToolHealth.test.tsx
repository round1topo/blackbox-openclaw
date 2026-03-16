import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, it, expect, vi, beforeEach } from "vitest";
import * as client from "../api/client.js";
import type { ToolHealthEntry } from "../types/api.js";
import { ToolHealth } from "./ToolHealth.js";

vi.mock("../api/client.js");

function wrapper(ui: React.ReactElement) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return (
    <QueryClientProvider client={qc}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>
  );
}

const lowSampleTool: ToolHealthEntry = {
  tool_name: "Bash",
  call_count: 2,
  success_count: 1,
  error_count: 1,
  success_rate: 50,
  avg_latency_ms: 120,
  p95_latency_ms: null,
  p95_insufficient_samples: true,
};

const healthyTool: ToolHealthEntry = {
  tool_name: "Read",
  call_count: 50,
  success_count: 49,
  error_count: 1,
  success_rate: 98,
  avg_latency_ms: 30,
  p95_latency_ms: 80,
  p95_insufficient_samples: false,
};

describe("ToolHealth", () => {
  beforeEach(() => {
    vi.mocked(client.fetchToolHealth).mockResolvedValue({
      tools: [lowSampleTool, healthyTool],
    });
  });

  it("renders tool rows", async () => {
    render(wrapper(<ToolHealth />));
    await waitFor(() => {
      expect(screen.getByText("Bash")).toBeInTheDocument();
      expect(screen.getByText("Read")).toBeInTheDocument();
    });
  });

  it("shows p95 n/a badge for low-sample tool", async () => {
    render(wrapper(<ToolHealth />));
    await waitFor(() => {
      expect(screen.getByText("p95 n/a")).toBeInTheDocument();
    });
  });

  it("shows low sample warning banner", async () => {
    render(wrapper(<ToolHealth />));
    await waitFor(() => {
      expect(screen.getByText(/1 tool with <20 samples/i)).toBeInTheDocument();
    });
  });

  it("shows p95 value for tool with enough samples", async () => {
    render(wrapper(<ToolHealth />));
    await waitFor(() => {
      expect(screen.getByText("80ms")).toBeInTheDocument();
    });
  });
});
