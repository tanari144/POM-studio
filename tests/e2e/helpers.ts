import { expect, type Page } from '@playwright/test';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

/** The built app under test: index.html at the repository root unless POM_HTML says otherwise. */
export const APP_URL = pathToFileURL(resolve(process.env.POM_HTML ?? 'index.html')).href;

export const VIEWPORTS = {
  desktop: { width: 1280, height: 900 },
  phone: { width: 390, height: 844 }
} as const;

export const TABS = [
  { id: 'chart', name: 'Charts' },
  { id: 'spherulite', name: 'Spherulite POM' },
  { id: 'crystal', name: 'Single crystal' },
  { id: 'matcher', name: 'Colour → Γ' },
  { id: 'methods', name: 'Methods & code' }
] as const;

/** Console errors seen on the page, ignoring the optional web font (blocked in tests). */
export function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => {
    if (m.type() === 'error' && !/ERR_FAILED|ERR_BLOCKED|fonts\.g/.test(m.text() + (m.location().url ?? ''))) errors.push(m.text());
  });
  return errors;
}

/** Opens the app with the web font blocked (so text renders identically on every run). */
export async function openApp(page: Page, opts: { viewport?: keyof typeof VIEWPORTS; theme?: 'dark' | 'light' } = {}) {
  await page.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());
  await page.setViewportSize(VIEWPORTS[opts.viewport ?? 'desktop']);
  await page.goto(APP_URL);
  await expect(page.locator('.pom')).toBeVisible();
  if (opts.theme === 'light') await page.getByRole('button', { name: 'Switch to the light theme' }).click();
  await settle(page);
}

export async function openTab(page: Page, name: string) {
  await page.getByRole('tab', { name, exact: true }).click();
  await settle(page);
}

/** Waits until React has rendered and every canvas has been painted. */
export async function settle(page: Page) {
  await page.evaluate(
    () =>
      new Promise<void>((done) => {
        let frames = 0;
        const tick = () => (++frames >= 4 ? done() : requestAnimationFrame(tick));
        requestAnimationFrame(tick);
      })
  );
  await page.waitForTimeout(150);
}

/** Number of canvases that contain at least one non-transparent pixel. */
export async function paintedCanvases(page: Page) {
  return page.evaluate(() =>
    [...document.querySelectorAll('canvas')].map((c) => {
      if (!c.width || !c.height) return false;
      const d = (c.getContext('2d') as CanvasRenderingContext2D).getImageData(0, 0, c.width, c.height).data;
      for (let i = 3; i < d.length; i += 4) if (d[i]) return true;
      return false;
    })
  );
}
