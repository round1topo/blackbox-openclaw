import { test, expect } from "@playwright/test";
import { ERROR_SUMMARY_RESPONSE } from "./fixtures.js";

test.beforeEach(async ({ page }) => {
  await page.route("/api/stats/errors*", (route) =>
    route.fulfill({ json: ERROR_SUMMARY_RESPONSE }),
  );
});

test("Error Attribution page — renders error rows", async ({ page }) => {
  await page.goto("/errors");

  await expect(page.getByText("Error Attribution")).toBeVisible();
  await expect(page.getByText("WebFetch")).toBeVisible();
  await expect(page.getByText("NetworkError")).toBeVisible();
  await expect(page.getByText("Read")).toBeVisible();
  await expect(page.getByText("FileNotFound")).toBeVisible();
});

test("Error Attribution page — shows total error count", async ({ page }) => {
  await page.goto("/errors");

  // 5 + 1 = 6 total errors
  await expect(page.getByText("6 total errors")).toBeVisible();
});

test("Error Attribution page — click row expands sample message", async ({ page }) => {
  await page.goto("/errors");

  const webFetchRow = page.getByRole("row").filter({ hasText: "WebFetch" });
  await webFetchRow.click();

  await expect(page.getByText(/ECONNREFUSED/)).toBeVisible();
});

test("Error Attribution page — since filter sends query param", async ({ page }) => {
  let capturedUrl = "";
  await page.route("/api/stats/errors*", (route) => {
    capturedUrl = route.request().url();
    return route.fulfill({ json: ERROR_SUMMARY_RESPONSE });
  });

  await page.goto("/errors");

  const dateInput = page.locator('input[type="date"]');
  await dateInput.fill("2026-03-01");

  await page.waitForResponse((r) => r.url().includes("since="));
  expect(capturedUrl).toContain("since=2026-03-01");
});

test("Error Attribution page — empty state when no errors", async ({ page }) => {
  await page.route("/api/stats/errors*", (route) => route.fulfill({ json: { errors: [] } }));

  await page.goto("/errors");
  await expect(page.getByText(/No errors recorded/)).toBeVisible();
});
