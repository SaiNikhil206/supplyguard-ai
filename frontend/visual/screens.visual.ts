import { expect, test, type Page } from '@playwright/test';

/** Screens reached after signing in, as [picture name, hash route]. */
const SCREENS: [string, string][] = [
  ['overview', '/'],
  ['my-work', '/my-work'],
  ['suppliers', '/suppliers'],
  ['supplier-360', '/suppliers/SUP-1008'],
  ['risk', '/risk'],
  ['recommendations', '/recommendations'],
  ['approvals', '/approvals'],
  ['what-if', '/what-if'],
  ['lifecycle', '/lifecycle'],
  ['integrations', '/integrations'],
  ['audit', '/audit'],
  ['reconciliation', '/reconciliation'],
  ['ai-usage', '/admin/ai-usage'],
  ['settings', '/settings'],
  ['profile', '/profile'],
];

/** The mock data is written around early December 2026, so "today" is fixed there. */
const NOW = new Date('2026-12-03T09:00:00Z');

async function settled(page: Page) {
  await expect(page.locator('h1').first()).toBeVisible();
  await page.waitForLoadState('networkidle');
  await expect(page.locator('[aria-busy="true"], [data-testid="section-loading"]')).toHaveCount(0);
  await page.evaluate(() => document.fonts.ready);
}

for (const theme of ['light', 'dark'] as const) {
  for (const width of [1440, 375]) {
    test(`${theme} ${width}px`, async ({ page }) => {
      const shot = (name: string) => expect.soft(page).toHaveScreenshot(`${name}-${width}-${theme}.png`, { fullPage: true });
      await page.setViewportSize({ width, height: width === 375 ? 812 : 900 });
      await page.clock.setFixedTime(NOW);
      await page.addInitScript((t) => {
        localStorage.setItem('sg-theme', t);
        // The guided tour would cover the first screen.
        localStorage.setItem('sg.tour.v1.USR-1', JSON.stringify({ status: 'skipped', step: 0 }));
      }, theme);

      await page.goto('/#/login');
      await settled(page);
      await shot('login');

      // Demo account of the mock API (src/mocks/fixtures.ts).
      await page.getByLabel('Username').fill('admin');
      await page.getByLabel('Password', { exact: true }).fill('demo123');
      await page.getByRole('button', { name: 'Sign in' }).click();
      await expect(page).not.toHaveURL(/login/);

      for (const [name, route] of SCREENS) {
        await test.step(name, async () => {
          await page.evaluate((r) => {
            location.hash = r;
          }, route);
          await expect(page).toHaveURL(new RegExp(`#${route}(\\?|$)`));
          await settled(page);
          await shot(name);
        });
      }
    });
  }
}
