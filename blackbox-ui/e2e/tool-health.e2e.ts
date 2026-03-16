import { test, expect } from "@playwright/test";
import { TOOL_HEALTH_RESPONSE } from "./fixtures.js";

test.beforeEach(async ({ page }) => {
  await page.route("/api/stats/health*", (route) => route.fulfill({ json: TOOL_HEALTH_RESPONSE }));
});

test("Tool Health page — renders all tools", async ({ page }) => {
  await page.goto("/health");

  await expect(page.getByText("Tool Health")).toBeVisible();
  await expect(page.getByText("Bash")).toBeVisible();
  await expect(page.getByText("Read")).toBeVisible();
  await expect(page.getByText("WebFetch")).toBeVisible();
});

test("Tool Health page — p95 n/a for low-sample tools", async ({ page }) => {
  await page.goto("/health");

  // Bash has only 2 calls — p95 should be suppressed
  await expect(page.getByText("p95 n/a")).toBeVisible();
  await expect(page.getByText("<20", { exact: true })).toBeVisible();
});

test("Tool Health page — shows low-sample warning banner", async ({ page }) => {
  await page.goto("/health");

  // 1 tool (Bash) has <20 samples
  await expect(page.getByText(/1 tool with <20 samples/)).toBeVisible();
});

test("Tool Health page — shows p95 value for tools with enough samples", async ({ page }) => {
  await page.goto("/health");

  // Read: p95 = 72ms, WebFetch: p95 = 890ms
  await expect(page.getByText("72ms")).toBeVisible();
  await expect(page.getByText("890ms")).toBeVisible();
});

test("Tool Health page — since filter sends query param", async ({ page }) => {
  let capturedUrl = "";
  await page.route("/api/stats/health*", (route) => {
    capturedUrl = route.request().url();
    return route.fulfill({ json: TOOL_HEALTH_RESPONSE });
  });

  await page.goto("/health");

  const dateInput = page.locator('input[type="date"]');
  await dateInput.fill("2026-01-01");

  await page.waitForResponse((r) => r.url().includes("since="));
  expect(capturedUrl).toContain("since=2026-01-01");
});

test("Tool Health page — clear button removes since filter", async ({ page }) => {
  await page.goto("/health");

  const dateInput = page.locator('input[type="date"]');
  await dateInput.fill("2026-01-01");

  const clearBtn = page.getByText("✕");
  await expect(clearBtn).toBeVisible();
  await clearBtn.click();

  await expect(clearBtn).not.toBeVisible();
});
