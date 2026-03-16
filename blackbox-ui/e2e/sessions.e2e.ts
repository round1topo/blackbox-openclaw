import { test, expect } from "@playwright/test";
import { SESSIONS_RESPONSE, SESSION_DETAIL_RESPONSE, SESSION_ID } from "./fixtures.js";

test.beforeEach(async ({ page }) => {
  // Playwright routes are LIFO — register most-specific LAST so it wins.
  // Catch-all for any /api/sessions/:id not otherwise matched
  await page.route("/api/sessions/**", (route) =>
    route.fulfill({ json: { session: SESSIONS_RESPONSE.sessions[1], events: [] } }),
  );
  // Specific session detail (overrides catch-all)
  await page.route(`/api/sessions/${SESSION_ID}`, (route) =>
    route.fulfill({ json: SESSION_DETAIL_RESPONSE }),
  );
  // List (exact path, registered last = highest priority for exact match)
  await page.route("/api/sessions", (route) => route.fulfill({ json: SESSIONS_RESPONSE }));
});

test("Sessions page — renders session list with status badges", async ({ page }) => {
  await page.goto("/");

  // Both sessions are visible
  await expect(page.getByText("abc12345…")).toBeVisible();
  await expect(page.getByText("def67890…")).toBeVisible();

  // Status badges are correct
  await expect(page.getByText("error").first()).toBeVisible();
  await expect(page.getByText("ok").first()).toBeVisible();
});

test("Sessions page — click session loads event timeline", async ({ page }) => {
  await page.goto("/");

  // Before click: placeholder prompt
  await expect(page.getByText("Click a session to view its event timeline.")).toBeVisible();

  // Click the first session
  await page.getByText("abc12345…").click();

  // Event timeline appears with tool names
  await expect(page.getByText("Bash")).toBeVisible();
  await expect(page.getByText("Read")).toBeVisible();
});

test("Sessions page — event row shows SIDE-EFFECT tag", async ({ page }) => {
  await page.goto("/");
  await page.getByText("abc12345…").click();

  await expect(page.getByText("SIDE-EFFECT")).toBeVisible();
  await expect(page.getByText("CONFIRM")).toBeVisible();
});

test("Sessions page — click event row expands args/error details", async ({ page }) => {
  await page.goto("/");
  await page.getByText("abc12345…").click();

  // Click the Bash row to expand
  const bashRow = page.getByRole("row").filter({ hasText: "Bash" });
  await bashRow.click();

  await expect(page.getByText(/ls -la/)).toBeVisible();
});

test("Sessions page — click second session deselects first", async ({ page }) => {
  await page.goto("/");
  await page.getByText("abc12345…").click();
  await expect(page.getByText("Bash")).toBeVisible();

  // Click the other session
  await page.getByText("def67890…").click();
  // No events (empty detail for session 2)
  await expect(page.getByText("No events recorded.")).toBeVisible();
});
