import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'node:path';
import { readFileSync, writeFileSync, rmSync, existsSync } from 'node:fs';
import type { Plugin } from 'vite';

// Builds the demo prototype: the cover and a few pages of the book in ONE self-contained HTML file
// (dist-prototype/index.html). It opens by double-click, with no server and no network.
//
//   npm run build:prototype
//   VITE_PROTOTYPE_PAGES=1,7,9 npm run build:prototype     # choose other pages
//
// The production build (vite.config.ts) is not affected. The prototype carries no CSP meta tag because
// everything in it is inline; the production build keeps its CSP.
process.env.VITE_PROTOTYPE_PAGES ??= '1,4,7,9';

const OUT = resolve(import.meta.dirname, 'dist-prototype');
const SEARCH = 'An internal prototype of an interactive children\u2019s book about money, in Arabic with a one-tap switch to English. '
  + 'The reader taps through a cover and three activity pages: sorting needs and wants, shopping within a budget, and a drag-and-drop neighbourhood map. '
  + 'Illustrated pages in red, blue and white. An interactive e-book or storybook demo.';

function singleFile(): Plugin {
  return {
    name: 'ld-single-file',
    apply: 'build',
    closeBundle() {
      const file = resolve(OUT, 'index.html');
      if (!existsSync(file)) return;
      const asset = (href: string) => readFileSync(resolve(OUT, href.replace(/^\.\//, '')), 'utf8');
      let html = readFileSync(file, 'utf8');
      html = html.replace(/<link rel="modulepreload"[^>]*>\s*/g, '');
      html = html.replace(/<link rel="stylesheet"[^>]*href="([^"]+)"[^>]*>/g, (_m, href: string) => `<style>${asset(href).replace(/<\/style/gi, '<\\/style')}</style>`);
      html = html.replace(/<script type="module"[^>]*src="([^"]+)"[^>]*><\/script>/g, (_m, src: string) => `<script type="module">${asset(src).replace(/<\/script/gi, '<\\/script')}</script>`);
      // The description tag is read by the private preview page the prototype can be published to.
      html = html.replace('</title>', ` (prototype)</title>\n    <meta name="claude:search" content="${SEARCH}" />`);
      const left = html.match(/(?:src|href)="\.\/assets\/[^"]+"/g);
      if (left) throw new Error(`single-file build still links to files: ${left.join(', ')}`);
      writeFileSync(file, html);
      rmSync(resolve(OUT, 'assets'), { recursive: true, force: true });
      rmSync(resolve(OUT, 'audio'), { recursive: true, force: true });
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [react(), singleFile()],
  build: {
    outDir: OUT,
    emptyOutDir: true,
    assetsInlineLimit: 100_000_000, // fonts and pictures become data URIs
    cssCodeSplit: false,
    sourcemap: false,
    rollupOptions: {
      input: { main: resolve(import.meta.dirname, 'index.html') },
      output: { inlineDynamicImports: true },
    },
  },
});
