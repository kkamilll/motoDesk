import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

const DEMO_DIR = 'dist-demo';

/** GitHub Pages nie ustawia nagłówków i nie zna adresów aplikacji: CSP trafia do HTML, a 404.html obsługuje podstrony. */
function githubPages(): Plugin {
  const csp = [
    "default-src 'self'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'"
  ].join('; ');
  return {
    name: 'motodesk-github-pages',
    apply: 'build',
    transformIndexHtml: () => [
      { tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: csp }, injectTo: 'head-prepend' },
      { tag: 'meta', attrs: { name: 'robots', content: 'noindex' }, injectTo: 'head' }
    ],
    closeBundle: () => fs.copyFileSync(path.join(DEMO_DIR, 'index.html'), path.join(DEMO_DIR, '404.html'))
  };
}

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  const demo = mode === 'demo';
  return {
    // Podkatalog strony, np. BASE_PATH=/MotoDesk/ na GitHub Pages
    base: process.env.BASE_PATH || '/',
    plugins: [react(), ...(demo ? [githubPages()] : [])],
    // W demo trasy serwera działają w przeglądarce, więc Express zastępuje mały router
    resolve: demo ? { alias: { express: fileURLToPath(new URL('./src/demo/router.ts', import.meta.url)) } } : {},
    build: {
      outDir: demo ? DEMO_DIR : 'dist',
      // Bez wklejania plików jako data: — CSP pozwala wczytywać czcionki tylko z własnej domeny
      assetsInlineLimit: 0
    },
    server: {
      port: 3000,
      proxy: { '/api': { target: 'http://localhost:4000', changeOrigin: true } }
    }
  };
});
