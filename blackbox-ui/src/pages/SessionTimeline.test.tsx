import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import { describe, it, expect, vi, beforeEach } from "vitest";
import * as client from "../api/client.js";
import type { SessionRow } from "../types/api.js";
import { SessionTimeline } from "./SessionTimeline.js";

vi.mock("../api/client.js");

const mockSession: SessionRow = {
  session_id: "abc12345-0000-0000-0000-000000000000",
  agent_id: "agent-1",
  started_at: 1_700_000_000_000,
  ended_at: 1_700_000_060_000,
  duration_ms: 60_000,
  tool_call_count: 3,
  error_count: 0,
  final_status: "ok",
};

function wrapper(ui: React.ReactElement) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return (
    <QueryClientProvider client={qc}>
      <MemoryRouter>
        <Routes>
          <Route index element={ui} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe("SessionTimeline", () => {
  beforeEach(() => {
    vi.mocked(client.fetchSessions).mockResolvedValue({
      sessions: [mockSession],
      total: 1,
    });
    vi.mocked(client.fetchSessionDetail).mockResolvedValue({
      session: mockSession,
      events: [],
    });
  });

  it("renders session list", async () => {
    render(wrapper(<SessionTimeline />));
    await waitFor(() => {
      expect(screen.getByText("Sessions")).toBeInTheDocument();
      expect(screen.getByText("abc12345…")).toBeInTheDocument();
    });
  });

  it("shows empty timeline prompt before selection", async () => {
    render(wrapper(<SessionTimeline />));
    await waitFor(() => {
      expect(screen.getByText("Click a session to view its event timeline.")).toBeInTheDocument();
    });
  });

  it("loads event timeline on session click", async () => {
    render(wrapper(<SessionTimeline />));
    await waitFor(() => screen.getByText("abc12345…"));
    fireEvent.click(screen.getByText("abc12345…"));
    await waitFor(() => {
      expect(client.fetchSessionDetail).toHaveBeenCalledWith(mockSession.session_id);
    });
  });
});
