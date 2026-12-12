import { mkdirSync } from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { join, resolve } from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { loadEnv, type Connect, type Plugin } from 'vite';
import type { ServerEnv } from '../src/env.ts';
import { handleRequest } from '../src/server.ts';
import { openLocalDatabase } from './localDatabase.ts';
import { openLocalFiles } from './localFiles.ts';

// Runs the server inside Vite's local servers, so `npm run dev` is all it takes.

/** The project's folder for local server data. Git ignores it. */
const ROOT = resolve(import.meta.dirname, '../..');
const DATA = join(ROOT, '.local-server');

function toRequest(message: IncomingMessage, origin: string): Request {
  const headers = new Headers();
  for (const [name, value] of Object.entries(message.headers)) {
    for (const item of [value ?? []].flat()) headers.append(name, item);
  }
  // On Cloudflare this header can be trusted, so never take it from the visitor.
  headers.set('cf-connecting-ip', message.socket.remoteAddress ?? 'unknown');
  const method = message.method ?? 'GET';
  const hungUp = new AbortController();
  message.once('close', () => {
    if (!message.complete) hungUp.abort();
  });
  const hasBody = method !== 'GET' && method !== 'HEAD';
  return new Request(new URL(message.url ?? '/', origin), {
    method,
    headers,
    redirect: 'manual',
    signal: hungUp.signal,
    ...(hasBody && { body: Readable.toWeb(message) as ReadableStream, duplex: 'half' }),
  });
}

async function send(response: Response, message: IncomingMessage, target: ServerResponse) {
  target.statusCode = response.status;
  for (const [name, value] of response.headers) {
    if (name !== 'set-cookie') target.setHeader(name, value);
  }
  const cookies = response.headers.getSetCookie();
  if (cookies.length > 0) target.setHeader('Set-Cookie', cookies);
  if (!response.body || message.method === 'HEAD') {
    await response.body?.cancel();
    target.end();
    return;
  }
  const body = Readable.fromWeb(response.body as Parameters<typeof Readable.fromWeb>[0]);
  await pipeline(body, target).catch((error: NodeJS.ErrnoException) => {
    // Browsers hang up all the time, for example when seeking in a video.
    if (error.code !== 'ERR_STREAM_PREMATURE_CLOSE') console.error(error);
  });
}

export function localServer(role: 'app' | 'preview'): Plugin {
  const middleware = (mode: string, ports: { app: number; preview: number }) => {
    const settings = loadEnv(mode, ROOT, ['VITE_', 'ADMIN_']);
    const appOrigin = settings.VITE_APP_ORIGIN || `http://localhost:${ports.app}`;
    const previewOrigin = settings.VITE_PREVIEW_ORIGIN || `http://localhost:${ports.preview}`;
    const origin = role === 'app' ? appOrigin : previewOrigin;

    // Opened by the first request that needs it: tests load this file too.
    let env: ServerEnv | undefined;
    const openEnv = (): ServerEnv => {
      mkdirSync(DATA, { recursive: true });
      return {
        db: openLocalDatabase(join(DATA, 'database.sqlite')).db,
        files: openLocalFiles(join(DATA, 'files')),
        adminPassphrase: settings.ADMIN_PASSPHRASE ?? '',
        appOrigin,
        previewOrigin,
      };
    };

    const handler: Connect.NextHandleFunction = (message, target, next) => {
      const answer = async () => {
        const response = await handleRequest(toRequest(message, origin), (env ??= openEnv()));
        if (response) await send(response, message, target);
        else next();
      };
      answer().catch(next);
    };
    return handler;
  };

  return {
    name: 'local-server',
    configureServer: (server) => {
      server.middlewares.use(middleware(server.config.mode, { app: 5173, preview: 5174 }));
    },
    configurePreviewServer: (server) => {
      server.middlewares.use(middleware(server.config.mode, { app: 4173, preview: 4174 }));
    },
  };
}
