/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { localServer } from './server/local/localServer.ts';

// Build/dev configuration for the simulator app (the trusted origin).
export default defineConfig({
  plugins: [localServer('app'), react()],
  server: {
    port: 5173,
    strictPort: true,
    // Vite lets every page on localhost read this server's files. That would
    // include uploaded websites, so it's off.
    cors: false,
    fs: {
      // Vite's own list, plus the data of client links.
      deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/.local-server/**'],
    },
    watch: { ignored: ['**/.local-server/**'] },
  },
  preview: {
    port: 4173,
    strictPort: true,
    cors: false,
  },
  build: {
    outDir: 'dist/app',
    emptyOutDir: true,
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./tests/setup.ts'],
    include: [
      'src/**/*.test.{ts,tsx}',
      'shared/**/*.test.ts',
      'preview-host/**/*.test.ts',
      'server/**/*.test.ts',
    ],
  },
});
