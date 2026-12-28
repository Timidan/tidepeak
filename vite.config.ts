import { defineConfig } from 'vite';
// The stylesheet sits beside index.html because its pictures are named from there.
// One plain script and no cross-origin tags, so the build also runs inside a private link's sandboxed frame.
// On the public site every build gets its own names, because browsers there keep scripts for hours.
const mark = process.env.VITE_RELAY ? '.[hash]' : '';
export default defineConfig({ base: './', build: { target: 'es2022', assetsInlineLimit: 0, modulePreload: false, chunkSizeWarningLimit: 2000, rollupOptions: { output: { codeSplitting: mark ? { groups: [{ name: 'pixi', test: /pixi/ }] } : false, entryFileNames: `game${mark}.js`, chunkFileNames: `[name]${mark}.js`, assetFileNames: `[name]${mark}[extname]` } } },
  plugins: [{ name: 'plain-tags', enforce: 'post', transformIndexHtml: h => h.replace(/ crossorigin/g, '') }] });
