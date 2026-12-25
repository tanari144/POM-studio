// Builds the single self-contained HTML file that GitHub Pages serves.
//
//   npm run build
//
// 1. esbuild bundles src/main.tsx (the app, with Preact standing in for React) into one
//    minified script, exactly as v2.2.0 was built.
// 2. The script is placed inside the template src/index.html (head tags, preamble, licences).
// 3. The result is written to dist/ and copied to the repository root, which is what
//    GitHub Pages publishes. Never edit the built file by hand: edit src/ and rebuild.
import { build } from 'esbuild';
import { mkdir, readFile, writeFile } from 'node:fs/promises';

const OUT_NAME = 'pom_studio_by_sundar.html';
const BUNDLE_MARKER = '/*__APP_BUNDLE__*/';

const result = await build({
  entryPoints: ['src/main.tsx'],
  bundle: true,
  minify: true,
  format: 'iife',
  target: 'es2018',
  alias: {
    react: 'preact/compat',
    'react-dom/client': 'preact/compat/client',
    'react-dom': 'preact/compat',
    'react/jsx-runtime': 'preact/jsx-runtime'
  },
  define: { 'process.env.NODE_ENV': '"production"' },
  write: false,
  logLevel: 'warning'
});

const js = result.outputFiles[0].text.replace(/\n$/, '');
if (/<\/script/i.test(js)) throw new Error('The bundle contains "</script", which would end the inline script early.');

const template = await readFile('src/index.html', 'utf8');
const parts = template.split(BUNDLE_MARKER);
if (parts.length !== 2) throw new Error(`src/index.html must contain ${BUNDLE_MARKER} exactly once.`);
const html = parts[0] + js + parts[1];

await mkdir('dist', { recursive: true });
await writeFile(`dist/${OUT_NAME}`, html);
await writeFile(OUT_NAME, html);

const kb = (n) => (n / 1024).toFixed(1) + ' KB';
console.log(`Built ${OUT_NAME}: ${kb(Buffer.byteLength(html))} (script ${kb(Buffer.byteLength(js))})`);
