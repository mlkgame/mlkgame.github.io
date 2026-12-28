import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig } from 'vite';

// Browsers keep the list of pictures for ten minutes, so new code could meet an old list. Its address changes with its contents.
const list = resolve(import.meta.dirname, 'public/assets/manifest.json');
const version = existsSync(list) ? createHash('sha256').update(readFileSync(list)).digest('hex').slice(0, 8) : '0';

export default defineConfig({
  define: { __ART_VERSION__: JSON.stringify(version) },
  // Relative URLs: works at the root of mlkgame.github.io and in a project subfolder.
  base: './',
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 900,
    rollupOptions: {
      input: {
        catalog: resolve(import.meta.dirname, 'index.html'),
        sumo: resolve(import.meta.dirname, 'games/sumo-stack/index.html'),
        fruit: resolve(import.meta.dirname, 'games/fruit-heist/index.html'),
      },
    },
  },
});
