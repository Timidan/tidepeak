import { defineConfig } from 'vite';
// The stylesheet sits beside index.html because its pictures are named from there.
// One plain script and no cross-origin tags, so the build also runs inside a private link's sandboxed frame.
export default defineConfig({ base: './', build: { target: 'es2022', assetsInlineLimit: 0, modulePreload: false, chunkSizeWarningLimit: 2000, rollupOptions: { output: { codeSplitting: false, entryFileNames: 'game.js', assetFileNames: '[name][extname]' } } },
  plugins: [{ name: 'plain-tags', enforce: 'post', transformIndexHtml: h => h.replace(/ crossorigin/g, '') }] });
