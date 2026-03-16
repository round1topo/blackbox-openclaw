import { test, expect } from "@playwright/test";
import { RISKY_EVENTS_RESPONSE, SESSION_ID } from "./fixtures.js";

test.beforeEach(async ({ page }) => {
  await page.route("/api/events/risky*", (route) => route.fulfill({ json: RISKY_EVENTS_RESPONSE }));
});

test("High Risk page — renders risky events with risk badges", async ({ page }) => {
  await page.goto("/risky");

  await expect(page.getByText("High Risk Audit")).toBeVisible();
  await expect(page.getByText("Bash")).toBeVisible();
  await expect(page.getByText("Write")).toBeVisible();

  // Risk badges
  const sideEffectBadges = page.getByText("SIDE-EFFECT");
  await expect(sideEffectBadges.first()).toBeVisible();
});

test("High Risk page — shows CONFIRM badge when requires_confirm=1", async ({ page }) => {
  await page.goto("/risky");
  await expect(page.getByText("CONFIRM")).toBeVisible();
});

test("High Risk page — shows target system", async ({ page }) => {
  await page.goto("/risky");
  await expect(page.getByText("shell")).toBeVisible();
  await expect(page.getByText("filesystem")).toBeVisible();
});

test("High Risk page — filter by session ID sends query param", async ({ page }) => {
  let capturedUrl = "";
  await page.route("/api/events/risky*", (route) => {
    capturedUrl = route.request().url();
    return route.fulfill({ json: { events: [], total: 0 } });
  });

  await page.goto("/risky");

  const filterInput = page.getByPlaceholder("Filter by session ID…");
  await filterInput.fill(SESSION_ID);

  // Wait for refetch with session_id param
  await page.waitForResponse((r) => r.url().includes("session_id="));
  expect(capturedUrl).toContain(`session_id=${SESSION_ID}`);
});

test("High Risk page — empty state when no risky events", async ({ page }) => {
  await page.route("/api/events/risky*", (route) =>
    route.fulfill({ json: { events: [], total: 0 } }),
  );

  await page.goto("/risky");
  await expect(page.getByText("No high-risk events found.")).toBeVisible();
});

test("High Risk page — click row expands args details", async ({ page }) => {
  await page.goto("/risky");

  const bashRow = page.getByRole("row").filter({ hasText: "Bash" });
  await bashRow.click();

  await expect(page.getByText(/rm -rf/)).toBeVisible();
});
