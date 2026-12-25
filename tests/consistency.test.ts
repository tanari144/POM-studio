/**
 * The web address, version, author and citation are written in several places
 * (APP_META, the HTML head, JSON-LD, the redirect page, README, package.json).
 * This test fails if any of them disagree, or if the old short name returns.
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { APP_META, citationText, creditLine } from '../src/data/meta';

const root = resolve(__dirname, '..');
const read = (f: string) => readFileSync(join(root, f), 'utf8');
const template = read('src/index.html');
const built = read('index.html');
const redirect = read('src/redirect.html');
const readme = read('README.md');
const pkg = JSON.parse(read('package.json'));
const attr = (html: string, re: RegExp) => html.match(re)?.[1];

describe('one address, version and author everywhere', () => {
  it('APP_META', () => {
    expect(APP_META.url).toBe('https://tanari144.github.io/POM-studio/');
    expect(APP_META.author).toBe('Shyam Sundar Pratap Tanari');
    expect(APP_META.role).toBe('Designed, developed and maintained by Shyam Sundar Pratap Tanari');
    expect(APP_META.title).toBe('First-Principles Michel-Lévy & Banded Spherulite POM Studio');
    expect(APP_META.license).toContain('CC0 1.0');
  });

  it('package.json', () => {
    expect(pkg.version).toBe(APP_META.version);
    expect(pkg.homepage).toBe(APP_META.url);
    expect(pkg.author).toBe(APP_META.author);
    expect(pkg.license).toBe('CC0-1.0');
  });

  for (const [name, html] of [
    ['template src/index.html', template],
    ['built index.html', built]
  ] as const) {
    it(`${name}: canonical, Open Graph, author and JSON-LD`, () => {
      expect(attr(html, /<link rel="canonical" href="([^"]+)"/)).toBe(APP_META.url);
      expect(attr(html, /<meta property="og:url" content="([^"]+)"/)).toBe(APP_META.url);
      expect(attr(html, /<meta name="author" content="([^"]+)"/)).toBe(APP_META.author);
      expect(html).toContain(`version ${APP_META.version}`);
      const ld = JSON.parse(attr(html, /<script type="application\/ld\+json">([\s\S]*?)<\/script>/)!);
      expect(ld.url).toBe(APP_META.url);
      expect(ld.softwareVersion).toBe(APP_META.version);
      expect(ld.name).toBe(APP_META.title);
      expect(JSON.stringify(ld.author)).toContain(APP_META.author);
    });
  }

  it('the old file name forwards to the new address', () => {
    expect(read('pom_studio_by_sundar.html')).toBe(redirect);
    expect(attr(redirect, /<link rel="canonical" href="([^"]+)"/)).toBe(APP_META.url);
    expect(attr(redirect, /<meta http-equiv="refresh" content="0; url=([^"]+)"/)).toBe(APP_META.url);
    expect(redirect).toContain(`location.replace('${APP_META.url}' + location.search + location.hash)`);
    expect(redirect).toContain('<meta name="robots" content="noindex, follow">');
  });

  it('README: link, version badge, credit and citation', () => {
    expect(readme).toContain(`](${APP_META.url})`);
    expect(readme).toContain(`version-${APP_META.version}-`);
    expect(readme).toContain(`**${APP_META.author}**`);
    expect(readme).toContain(`> ${APP_META.authorCitation} (${APP_META.year}). *${APP_META.title}* (Version ${APP_META.version}) [Software]. ${APP_META.url}`);
    // GitHub Pages runs README.md through Jekyll: Liquid tags would be swallowed
    expect(readme).not.toMatch(/\{\{|\{%/);
  });

  it('citation and figure credit', () => {
    expect(citationText()).toBe(
      `Tanari, S. S. P. (${APP_META.year}). ${APP_META.title} (Version ${APP_META.version}) [Software]. ${APP_META.url}.`
    );
    expect(creditLine()).toBe(`Michel-Lévy & Spherulite POM Studio v${APP_META.version}, by Shyam Sundar Pratap Tanari; CC0 1.0 (public domain dedication)`);
  });
});

describe('no leftovers of the old name or address', () => {
  const files = (dir: string): string[] =>
    readdirSync(join(root, dir)).flatMap((f) => {
      const p = join(dir, f);
      return statSync(join(root, p)).isDirectory() ? files(p) : [p];
    });
  const checked = [...files('src'), 'index.html', 'README.md', 'package.json', 'LICENSE'];
  it.each(checked)('%s', (f) => {
    const text = read(f);
    expect(text).not.toContain('Sundar Tanari');
    expect(text).not.toContain('pratap144');
    expect(text).not.toContain('POM-studio-by-sundar');
    expect(text).not.toMatch(/PolarChroma/i);
  });
});
