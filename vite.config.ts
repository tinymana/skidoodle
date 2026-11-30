import { resolve } from 'node:path';
import { defineConfig } from 'vitest/config';

const root = import.meta.dirname;

export default defineConfig({
  // Relative base so the site works at https://<user>.github.io/<repo>/ (GitHub Pages) or any sub-path.
  base: './',
  server: { host: true },
  build: {
    rollupOptions: {
      input: {
        home: resolve(root, 'index.html'),
        play: resolve(root, 'play/index.html'),
        notes: resolve(root, 'notes/index.html'),
      },
    },
  },
  test: { environment: 'node', include: ['tests/**/*.test.ts'] },
});
