import { resolve } from 'node:path';
import { defineConfig, type Connect, type Plugin } from 'vite';
import { localServer } from './server/local/localServer.ts';

// Build/dev configuration for the preview host: a separate origin that serves
// uploaded (untrusted) websites, isolated from the simulator app.
const root = resolve(import.meta.dirname, 'preview-host');

/** Makes the local servers answer like the real host will. */
function hostRules(): Plugin {
  const rewrite =
    (rules: Array<[RegExp, string]>): Connect.NextHandleFunction =>
    (request, _response, next) => {
      const rule = rules.find(([pattern]) => pattern.test(request.url ?? ''));
      if (rule) request.url = rule[1];
      next();
    };
  // Uploaded websites are served by the Service Worker. Requests that get here
  // anyway show the 404 page, which starts it again.
  const websites: [RegExp, string] = [/^\/p\//, '/404.html'];
  return {
    name: 'preview-host-rules',
    configureServer: (server) => {
      server.middlewares.use(rewrite([websites, [/^\/preview-sw\.js(\?|$)/, '/src/sw.ts']]));
    },
    configurePreviewServer: (server) => {
      server.middlewares.use(rewrite([websites]));
    },
  };
}

export default defineConfig({
  root,
  appType: 'mpa',
  // Settings live in the project's root folder, next to the app's.
  envDir: import.meta.dirname,
  plugins: [localServer('preview'), hostRules()],
  // A separate dependency cache: sharing the app's cache makes the two dev
  // servers invalidate each other's pre-bundled dependencies (blank page).
  cacheDir: resolve(import.meta.dirname, 'node_modules/.vite-preview-host'),
  server: {
    port: 5174,
    strictPort: true,
    fs: {
      // Uploaded websites share this server's origin, so they can read whatever
      // it serves. Only the preview host's own code, never the project folder.
      allow: [root, resolve(import.meta.dirname, 'shared')],
    },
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
        404: resolve(root, '404.html'),
        'preview-sw': resolve(root, 'src/sw.ts'),
      },
      output: {
        // The Service Worker needs a fixed address at the root to cover the whole origin.
        entryFileNames: ({ name }) =>
          name === 'preview-sw' ? '[name].js' : 'assets/[name]-[hash].js',
      },
    },
  },
});
