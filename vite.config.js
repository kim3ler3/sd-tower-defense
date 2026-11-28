import { defineConfig } from 'vite';

export default defineConfig({
  base: '/sd-tower-defense/',
  server: { host: '127.0.0.1', port: 5231, strictPort: true },
  preview: { host: '127.0.0.1', port: 5232, strictPort: true },
  build: { outDir: 'dist', assetsInlineLimit: 0 },
});
