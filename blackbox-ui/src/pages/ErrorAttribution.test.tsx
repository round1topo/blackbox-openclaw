import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, it, expect, vi, beforeEach } from "vitest";
import * as client from "../api/client.js";
import type { ErrorSummaryEntry } from "../types/api.js";
import { ErrorAttribution } from "./ErrorAttribution.js";

vi.mock("../api/client.js");

function wrapper(ui: React.ReactElement) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return (
    <QueryClientProvider client={qc}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>
  );
}

const errorEntry: ErrorSummaryEntry = {
  tool_name: "WebFetch",
  error_type: "NetworkError",
  error_count: 5,
  last_seen_at: 1_700_000_000_000,
  sample_message: "Connection refused",
};

describe("ErrorAttribution", () => {
  beforeEach(() => {
    vi.mocked(client.fetchErrorSummary).mockResolvedValue({
      errors: [errorEntry],
    });
  });

  it("renders error row", async () => {
    render(wrapper(<ErrorAttribution />));
    await waitFor(() => {
      expect(screen.getByText("WebFetch")).toBeInTheDocument();
      expect(screen.getByText("NetworkError")).toBeInTheDocument();
      expect(screen.getByText("5")).toBeInTheDocument();
    });
  });

  it("shows total error count", async () => {
    render(wrapper(<ErrorAttribution />));
    await waitFor(() => {
      expect(screen.getByText("5 total errors")).toBeInTheDocument();
    });
  });

  it("shows empty state when no errors", async () => {
    vi.mocked(client.fetchErrorSummary).mockResolvedValue({ errors: [] });
    render(wrapper(<ErrorAttribution />));
    await waitFor(() => {
      expect(screen.getByText(/No errors recorded/)).toBeInTheDocument();
    });
  });
});
