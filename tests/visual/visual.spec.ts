/**
 * Pixel-exact screenshot regression (run on your own computer, not in CI):
 *
 *   npm run test:visual           compare the build with the saved screenshots
 *   npm run test:visual:update    save new screenshots after an intended change
 *
 * Screenshots live in tests/visual/__screenshots__/<platform>/ and are not committed:
 * fonts differ between operating systems, and the calculated colours are already
 * guarded bit for bit by the golden-value unit tests.
 */
import { expect, test } from '@playwright/test';
import { openApp, openTab, settle, TABS } from '../e2e/helpers';

test.skip(!process.env.POM_VISUAL, 'Visual regression runs only with POM_VISUAL=1 (npm run test:visual).');

const SPECIMENS = ['Quartz', 'Calcite', 'Sapphire', 'Magnesium fluoride', 'Rutile', 'Ice Ih', 'Fluorite', 'Gypsum', 'Olivine', 'Muscovite', 'Zircon', 'First-order red plate', 'Quarter-wave plate'];
const CRYSTALS = [
  'Calcite, cleavage rhomb, 10 µm',
  'Calcite, basal section, 30 µm',
  'Quartz, prism section, 30 µm',
  'Quartz, basal section, 30 µm',
  'Sapphire, c-plane window, 0.5 mm',
  'Rutile, prism section, 5 µm',
  'Zircon, prism section, 30 µm',
  'Apatite, prism section, 30 µm',
  'Ice Ih, basal section, 0.5 mm',
  'Muscovite, cleavage flake, 30 µm',
  'Aragonite, basal section, 30 µm',
  'Barite, section ⊥ Bxa, 30 µm',
  'Gypsum, (010) cleavage flake, 58 µm',
  'Olivine, section ⊥ optic axis, 30 µm',
  'Olivine, section ∥ X and Z, 30 µm',
  'Fluorite, any section, 30 µm'
];
const SPHERULITES = ['Polyethylene (sign-reversing bands)', 'PLLA, banded', 'PHB, banded', 'PEO, non-banded', 'Chalcedony fibres'];

for (const theme of ['dark', 'light'] as const)
  for (const viewport of ['desktop', 'phone'] as const)
    for (const tab of TABS)
      test(`${tab.id} ${viewport} ${theme}`, async ({ page }) => {
        await openApp(page, { viewport, theme });
        await openTab(page, tab.name);
        await expect(page).toHaveScreenshot(`tab-${tab.id}-${viewport}-${theme}.png`, { fullPage: true });
      });

test('every specimen on the chart', async ({ page }) => {
  await openApp(page, { theme: 'light' });
  for (const [i, name] of SPECIMENS.entries()) {
    await page.locator(`button.pom-spec[title^="${name}: "]`).click();
    await settle(page);
    await expect(page.locator('main')).toHaveScreenshot(`specimen-${String(i).padStart(2, '0')}.png`);
  }
});

test('every single-crystal preset', async ({ page }) => {
  await openApp(page, { theme: 'light' });
  await openTab(page, 'Single crystal');
  for (const [i, title] of CRYSTALS.entries()) {
    await page.locator(`button.pom-spec[title="${title}"]`).click();
    await settle(page);
    await expect(page.locator('main')).toHaveScreenshot(`crystal-${String(i).padStart(2, '0')}.png`);
  }
});

test('every spherulite preset', async ({ page }) => {
  await openApp(page, { theme: 'dark' });
  await openTab(page, 'Spherulite POM');
  for (const [i, name] of SPHERULITES.entries()) {
    await page.getByRole('button', { name, exact: false }).first().click();
    await settle(page);
    await expect(page.locator('main')).toHaveScreenshot(`spherulite-${i}.png`);
  }
});
