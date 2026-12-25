import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    // the app is written against React's API and runs on Preact, exactly as in the build
    alias: [
      { find: /^react-dom\/client$/, replacement: 'preact/compat/client' },
      { find: /^react-dom$/, replacement: 'preact/compat' },
      { find: /^react\/jsx-runtime$/, replacement: 'preact/jsx-runtime' },
      { find: /^react$/, replacement: 'preact/compat' }
    ]
  },
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node'
  }
});
