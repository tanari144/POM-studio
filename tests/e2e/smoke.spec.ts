/**
 * Browser smoke tests of the built single-file app (run in CI and by `npm run test:e2e`).
 * They check behaviour, not pixels: every tab and preset renders without errors, every
 * figure is painted, the phone layout never scrolls sideways, the page makes no network
 * requests beyond the optional web font, and the old file name forwards to the new address.
 */
import { expect, test } from '@playwright/test';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { APP_URL, collectErrors, openApp, openTab, paintedCanvases, settle, TABS } from './helpers';

const NEW_ADDRESS = 'https://tanari144.github.io/POM-studio/';

for (const theme of ['dark', 'light'] as const)
  for (const viewport of ['desktop', 'phone'] as const)
    test(`every tab renders (${viewport}, ${theme})`, async ({ page }) => {
      const errors = collectErrors(page);
      await openApp(page, { viewport, theme });
      await expect(page.locator('.pom')).toHaveAttribute('data-theme', theme);
      for (const tab of TABS) {
        await openTab(page, tab.name);
        await expect(page.getByRole('tab', { name: tab.name, exact: true })).toHaveAttribute('aria-selected', 'true');
        const painted = await paintedCanvases(page);
        if (tab.id !== 'methods') expect(painted.length, `${tab.name}: canvases`).toBeGreaterThan(0);
        expect(painted.every(Boolean), `${tab.name}: every canvas painted`).toBe(true);
        const width = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, view: window.innerWidth }));
        expect(width.scroll, `${tab.name}: no sideways scrolling`).toBeLessThanOrEqual(width.view);
      }
      expect(errors).toEqual([]);
    });

test('the phone layout also fits a 320 px screen', async ({ page }) => {
  await openApp(page, { viewport: 'phone' });
  await page.setViewportSize({ width: 320, height: 700 });
  for (const tab of TABS) {
    await openTab(page, tab.name);
    const w = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(w, tab.name).toBeLessThanOrEqual(320);
  }
});

test('every single-crystal preset renders', async ({ page }) => {
  const errors = collectErrors(page);
  await openApp(page);
  await openTab(page, 'Single crystal');
  const presets = page.locator('button.pom-spec');
  const n = await presets.count();
  expect(n).toBe(16);
  for (let i = 0; i < n; i++) {
    await presets.nth(i).click();
    await settle(page);
    expect((await paintedCanvases(page)).every(Boolean), (await presets.nth(i).getAttribute('title')) ?? `preset ${i}`).toBe(true);
  }
  expect(errors).toEqual([]);
});

test('every specimen on the chart renders', async ({ page }) => {
  const errors = collectErrors(page);
  await openApp(page);
  const specimens = page.locator('button.pom-spec');
  const n = await specimens.count();
  expect(n).toBe(13);
  for (let i = 0; i < n; i++) {
    await specimens.nth(i).click();
    await settle(page);
  }
  expect((await paintedCanvases(page)).every(Boolean)).toBe(true);
  expect(errors).toEqual([]);
});

test('the page works offline: no requests other than the optional web font', async ({ page }) => {
  const external = new Set<string>();
  await page.route(/^https?:/, (r) => {
    external.add(new URL(r.request().url()).hostname);
    return r.abort();
  });
  const errors = collectErrors(page);
  await page.goto(APP_URL);
  await expect(page.locator('.pom')).toBeVisible();
  for (const tab of TABS) await openTab(page, tab.name);
  expect([...external].filter((h) => !/^fonts\.(googleapis|gstatic)\.com$/.test(h))).toEqual([]);
  expect(errors).toEqual([]);
});

test('Methods tab shows the citation with the full name and the permanent address', async ({ page }) => {
  await openApp(page);
  await openTab(page, 'Methods & code');
  const text = await page.locator('main').innerText();
  expect(text).toContain('Tanari, S. S. P. (2026)');
  expect(text).toContain(NEW_ADDRESS);
  expect(text).toContain('Shyam Sundar Pratap Tanari');
});

test('the old file name forwards to the new address, keeping ?query and #hash', async ({ page }) => {
  await page.route(`${NEW_ADDRESS}**`, (r) => r.fulfill({ contentType: 'text/html', body: '<title>new address</title>' }));
  const old = pathToFileURL(resolve('pom_studio_by_sundar.html')).href;
  await page.goto(`${old}?tab=crystal#top`);
  await page.waitForURL(`${NEW_ADDRESS}**`);
  expect(page.url()).toBe(`${NEW_ADDRESS}?tab=crystal#top`);
});
