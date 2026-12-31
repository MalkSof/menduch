import tailwindcss from '@tailwindcss/vite';
import vue from '@vitejs/plugin-vue';
import { defineConfig } from 'vitest/config';
import { englishSite } from './src/en/vite-plugin.ts';
import { fillShell } from './src/home-html.ts';

const API = process.env.MENDUCH_API ?? 'http://localhost:3000';

export default defineConfig({
  plugins: [
    vue(),
    tailwindcss(),
    { name: 'menduch-shell', transformIndexHtml: { order: 'pre', handler: fillShell } },
    englishSite(import.meta.dirname),
  ],
  build: { rolldownOptions: { input: ['index.html', 'en.html'] } },
  server: {
    port: 5173,
    // Same-origin in development: auth cookies and websockets just work.
    proxy: {
      '/api': { target: API, changeOrigin: false },
      '/socket.io': { target: API, ws: true, changeOrigin: false },
      // MCP endpoint and OAuth discovery, so MCP clients can use this origin too.
      '/mcp': { target: API, changeOrigin: false },
      '/.well-known': { target: API, changeOrigin: false },
    },
  },
  test: {
    environment: 'happy-dom',
    include: ['src/**/*.test.ts'],
    // Some tests play dozens of whole matches; a busy CI machine takes several seconds over them.
    testTimeout: 30_000,
  },
});
