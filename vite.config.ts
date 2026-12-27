import { resolve } from 'node:path';
import { defineConfig } from 'vite';

export default defineConfig({
  // Relative URLs: works at the root of mlkgame.github.io and in a project subfolder.
  base: './',
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 900,
    rollupOptions: {
      input: {
        catalog: resolve(import.meta.dirname, 'index.html'),
        sumo: resolve(import.meta.dirname, 'games/sumo-stack/index.html'),
      },
    },
  },
});
