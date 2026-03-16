import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { Layout } from "./components/Layout.js";
import { ErrorAttribution } from "./pages/ErrorAttribution.js";
import { HighRiskAudit } from "./pages/HighRiskAudit.js";
import { SessionTimeline } from "./pages/SessionTimeline.js";
import { ToolHealth } from "./pages/ToolHealth.js";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 5_000,
    },
  },
});

const root = document.getElementById("root");
if (!root) throw new Error("No #root element");

createRoot(root).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<SessionTimeline />} />
            <Route path="risky" element={<HighRiskAudit />} />
            <Route path="health" element={<ToolHealth />} />
            <Route path="errors" element={<ErrorAttribution />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
  </StrictMode>,
);
