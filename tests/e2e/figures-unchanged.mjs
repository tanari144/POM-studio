// Compares two builds of the app: every canvas (pixel hash and size) and every colour swatch that the
// engine writes into the page (inline background colours), on every tab, in both themes, on desktop
// and phone, and for every single-crystal and spherulite preset.
//   node tests/e2e/figures-unchanged.mjs <reference.html> <candidate.html>
// A redesign of the interface must report 0 differences.
import { chromium } from 'playwright';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';

const [refFile, newFile] = process.argv.slice(2).map((f) => pathToFileURL(resolve(f)).href);
const TABS = ['Charts', 'Spherulite POM', 'Single crystal', 'Colour → Γ', 'Methods & code'];
const VIEWPORTS = { desktop: { width: 1280, height: 900 }, phone: { width: 390, height: 844 } };

async function snapshot(browser, url, viewport, theme) {
  const page = await browser.newPage({ viewport: VIEWPORTS[viewport], deviceScaleFactor: 1, reducedMotion: 'reduce' });
  await page.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());
  await page.goto(url);
  await page.locator('.pom').waitFor();
  if (theme === 'light') await page.getByRole('button', { name: 'Switch to the light theme' }).click();
  const grab = (label) =>
    page.evaluate((label) => {
      const hash = (d) => { let h = 2166136261; for (let i = 0; i < d.length; i++) h = Math.imul(h ^ d[i], 16777619); return (h >>> 0).toString(16); };
      const canvases = [...document.querySelectorAll('canvas')].map((c, i) => {
        if (!c.width || !c.height) return `${label} canvas${i} empty`;
        return `${label} canvas${i} ${c.width}x${c.height} ${hash(c.getContext('2d').getImageData(0, 0, c.width, c.height).data)}`;
      });
      const swatches = [...document.querySelectorAll('.pom [style*="background"]')].map((e, i) => `${label} swatch${i} ${e.style.background || e.style.backgroundColor}`);
      return [...canvases, ...swatches];
    }, label);
  const settle = () => page.waitForTimeout(250);
  const out = [];
  for (const tab of TABS) {
    await page.getByRole('tab', { name: tab, exact: true }).click();
    await settle();
    out.push(...(await grab(`${viewport}/${theme}/${tab}`)));
    if (tab === 'Single crystal' || tab === 'Spherulite POM') {
      const presets = tab === 'Single crystal' ? page.locator('button.pom-spec') : page.locator('.pom-stage .pom-strip button');
      const n = await presets.count();
      for (let i = 0; i < n; i++) {
        await presets.nth(i).click();
        await settle();
        out.push(...(await grab(`${viewport}/${theme}/${tab}/preset${i}`)));
      }
    }
  }
  await page.close();
  return out;
}

const browser = await chromium.launch();
let diffs = 0;
let total = 0;
for (const viewport of ['desktop', 'phone'])
  for (const theme of ['dark', 'light']) {
    const [a, b] = [await snapshot(browser, refFile, viewport, theme), await snapshot(browser, newFile, viewport, theme)];
    total += a.length;
    if (a.length !== b.length) { console.log(`${viewport}/${theme}: ${a.length} vs ${b.length} items`); diffs++; }
    a.forEach((x, i) => { if (x !== b[i]) { diffs++; if (diffs <= 15) console.log(`DIFF\n  was ${x}\n  now ${b[i]}`); } });
  }
await browser.close();
console.log(`${total} canvases and swatches compared, ${diffs} differences`);
process.exit(diffs ? 1 : 0);
