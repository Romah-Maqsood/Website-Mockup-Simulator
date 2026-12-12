import { resolve } from 'node:path';
import { defineConfig } from 'vite';

// Build/dev configuration for the preview host: a separate origin that serves
// uploaded (untrusted) websites, isolated from the simulator app.
const root = resolve(import.meta.dirname, 'preview-host');

export default defineConfig({
  root,
  // A separate dependency cache: sharing the app's cache makes the two dev
  // servers invalidate each other's pre-bundled dependencies (blank page).
  cacheDir: resolve(import.meta.dirname, 'node_modules/.vite-preview-host'),
  server: {
    port: 5174,
    strictPort: true,
  },
  preview: {
    port: 4174,
    strictPort: true,
  },
  build: {
    outDir: resolve(import.meta.dirname, 'dist/preview'),
    emptyOutDir: true,
    rollupOptions: {
      input: {
        bridge: resolve(root, 'bridge.html'),
      },
    },
  },
});
