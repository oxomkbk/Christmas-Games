import { defineConfig } from 'vite';
import { existsSync, renameSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('.', import.meta.url));

// Relative base: the build runs from any folder or sub-path.
// The dev entry is game.html, so the repo-root index.html can be a redirect to dist/ for GitHub Pages.
export default defineConfig({
  base: './',
  plugins: [
    {
      name: 'game-entry',
      configureServer(server) {
        server.middlewares.use((req, _res, next) => {
          if (req.url === '/' || req.url === '/index.html') req.url = '/game.html';
          next();
        });
      },
      closeBundle() {
        const built = `${root}dist/game.html`;
        if (existsSync(built)) renameSync(built, `${root}dist/index.html`);
      },
    },
  ],
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 1500,
    assetsInlineLimit: 0,
    rollupOptions: {
      input: `${root}game.html`,
      output: { manualChunks: { three: ['three'], gsap: ['gsap'] } },
    },
  },
});
