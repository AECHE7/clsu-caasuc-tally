import { expect, test } from "@playwright/test";

test.describe("CAASUC 3 Public Scoreboard, Broadcast Display & Staff Portal", () => {
  test("/ loads standings cleanly, keeps PTS visible, and expands awards drawer without overflow", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(err.message));

    await page.goto("/", { waitUntil: "load" });

    // Wait for standings table to populate (SSR renders immediately)
    const table = page.locator(".table-card table").first();
    await expect(table).toBeVisible();
    await expect(table.locator("tbody tr.rise-row").first()).toBeVisible();

    // Check zero horizontal overflow on Overview
    const overviewOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth + 2,
    );
    expect(overviewOverflow).toBe(true);

    // Switch to full Medal Table view (hydration-safe retry on SSR pages)
    const tableTab = page.locator(
      'button:visible:has-text("Medal Table"), button:visible:has-text("Table")',
    );
    const fullTable = page.locator(".table-card table").first();
    await expect(async () => {
      await tableTab.first().click();
      await expect(fullTable.locator("tbody tr.rise-row")).toHaveCount(12, { timeout: 2000 });
    }).toPass({ timeout: 12_000 });

    // Verify Pts column is fully inside viewport (protects mobile PTS clipping fix)
    const ptsTh = fullTable.locator("thead th", { hasText: /^Pts$/i }).first();
    await expect(ptsTh).toBeVisible();
    const ptsBox = await ptsTh.boundingBox();
    const vw = page.viewportSize()?.width ?? 1280;
    expect(ptsBox).not.toBeNull();
    if (ptsBox) {
      expect(ptsBox.x + ptsBox.width).toBeLessThanOrEqual(vw + 2);
    }

    // Expand the #1 university row and verify drawer + zero overflow
    await fullTable.locator("tbody tr.rise-row").first().click();
    await expect(fullTable.locator("tbody tr.drawer-row")).toHaveCount(1);

    const drawerOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth + 2,
    );
    expect(drawerOverflow).toBe(true);
    expect(errors).toEqual([]);
  });

  test("/display broadcast board renders standings with zero horizontal overflow", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(err.message));

    await page.goto("/display", { waitUntil: "domcontentloaded" });
    await expect(page.locator(".table-card table tbody tr.rise-row").first()).toBeVisible();

    const okWidth = await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth + 2,
    );
    expect(okWidth).toBe(true);
    expect(errors).toEqual([]);
  });

  test("/encode renders staff login gate cleanly", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(err.message));

    await page.goto("/encode", { waitUntil: "domcontentloaded" });
    await expect(page.getByRole("heading", { name: /Result Encoder Sign-In/i })).toBeVisible();
    await expect(page.locator('input[name="key"]')).toBeVisible();

    const okWidth = await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth + 2,
    );
    expect(okWidth).toBe(true);
    expect(errors).toEqual([]);
  });
});
