import { expect, test } from "@playwright/test";

test.describe("CAASUC 3 Fan Arcade & Online 1v1 Duel", () => {
  test("Solo Arcade loads all 4 games, mode switch, and badges cleanly", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(err.message));

    await page.goto("/arcade", { waitUntil: "domcontentloaded" });

    await expect(page.getByRole("tab", { name: /Solo Arcade/i })).toBeVisible();
    await expect(page.getByRole("tab", { name: /1v1 Online Duel/i })).toBeVisible();

    await expect(page.getByRole("tab", { name: /Medal Dash/i })).toBeVisible();
    await expect(page.getByRole("tab", { name: /Trophy Catch/i })).toBeVisible();
    await expect(page.getByRole("tab", { name: /Mascot Match/i })).toBeVisible();
    await expect(page.getByRole("tab", { name: /Stage Beat/i })).toBeVisible();

    await expect(page.getByRole("heading", { name: /Achievement Badges/i })).toBeVisible();

    const okWidth = await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth + 2,
    );
    expect(okWidth).toBe(true);
    expect(errors).toEqual([]);
  });

  test("Two phones create/join 1v1 lobby, agree on game, enforce Ready gate, and leave cleanly", async ({
    browser,
  }, testInfo) => {
    test.skip(
      testInfo.project.name !== "desktop-chrome",
      "Multi-context 2-phone duel test runs once per suite",
    );

    const contextA = await browser.newContext({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      isMobile: true,
    });
    const contextB = await browser.newContext({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      isMobile: true,
    });

    try {
      const pageA = await contextA.newPage();
      const pageB = await contextB.newPage();

      // Phone A creates a 1v1 lobby (ensure client hydration before switching tabs)
      await pageA.goto("/arcade", { waitUntil: "load" });
      const duelTabA = pageA.getByRole("tab", { name: /1v1 Online Duel/i });
      await expect(async () => {
        await duelTabA.click();
        await expect(duelTabA).toHaveAttribute("aria-selected", "true", { timeout: 1500 });
      }).toPass({ timeout: 10_000 });
      await pageA.locator(".duel-create-btn").click();

      const codeChipA = pageA.locator(".duel-code-chip");
      await expect(codeChipA).toBeVisible();
      const roomCode = (await codeChipA.innerText()).trim();
      expect(roomCode).toMatch(/^[A-Z0-9]{4,8}$/);

      // Phone B joins via direct invite link (?duel=CODE)
      await pageB.goto(`/arcade?duel=${roomCode}`, { waitUntil: "load" });
      await expect(pageB.locator(".duel-code-chip")).toHaveText(roomCode);

      // Both players see 2 filled fighter cards
      await expect(pageB.locator(".duel-fighter-card:not(.is-empty)")).toHaveCount(2);
      await expect(pageA.locator(".duel-fighter-card:not(.is-empty)")).toHaveCount(2);

      // Mutual Game Agreement: Phone B switches game to Stage Beat -> Phone A updates
      await pageB.locator(".duel-game-pills").getByRole("radio", { name: /Stage Beat/i }).click();
      await expect(
        pageA.locator(".duel-game-pills").getByRole("radio", { name: /Stage Beat/i }),
      ).toHaveAttribute("aria-checked", "true");

      // Mutual Ready Gate: Phone A readies up -> match stays in lobby until Phone B also readies
      await pageA.locator(".duel-ready-cta").click();
      await expect(pageA.locator(".duel-ready-cta")).toContainText(/Ready/i);
      await expect(pageB.locator(".duel-fighter-card").first()).toContainText(/READY/i);
      await expect(pageB.locator(".duel-ready-cta")).toBeVisible();

      // Clean Teardown: both players leave so zero test lobbies remain in Neon
      await pageB.getByRole("button", { name: /^Leave$/i }).click();
      await expect(pageB.getByText(/Waiting Lounge/i)).toBeVisible();

      await pageA.getByRole("button", { name: /^Leave$/i }).click();
      await expect(pageA.getByText(/Waiting Lounge/i)).toBeVisible();
    } finally {
      await contextA.close();
      await contextB.close();
    }
  });
});
