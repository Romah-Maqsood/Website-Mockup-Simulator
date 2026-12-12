import { adminApi } from './adminApi.ts';
import type { ServerEnv } from './env.ts';
import { HttpError, json } from './http.ts';
import { serveShared } from './serveShared.ts';
import { visitorApi } from './visitorApi.ts';

// The server behind client links. It only uses web standards and what's in
// ServerEnv, so the same code runs on Cloudflare and on this computer.

async function answerApi(
  request: Request,
  url: URL,
  env: ServerEnv,
  now: number,
): Promise<Response> {
  // Uploaded websites can send requests here too, and browsers may add the
  // admin's cookie to them. Only requests made by the app itself are accepted.
  const origin = request.headers.get('origin');
  if (origin === null ? request.method !== 'GET' : origin !== env.appOrigin) {
    throw new HttpError(403, 'This request didn’t come from the app.');
  }
  if (/^\/api\/visit(\/|$)/.test(url.pathname)) {
    return visitorApi(request, url.pathname, env, now);
  }
  if (url.pathname.startsWith('/api/admin/')) return adminApi(request, url, env, now);
  throw new HttpError(404, 'That doesn’t exist.');
}

/** Answers a request, or returns null for addresses that are ordinary files of the app. */
export async function handleRequest(
  request: Request,
  env: ServerEnv,
  now = Date.now(),
): Promise<Response | null> {
  const url = new URL(request.url);
  try {
    if (url.origin === env.previewOrigin) return await serveShared(request, url, env, now);
    if (url.origin === env.appOrigin && /^\/api(\/|$)/.test(url.pathname)) {
      return await answerApi(request, url, env, now);
    }
    return null;
  } catch (error) {
    if (error instanceof HttpError) return json({ error: error.message }, error.status);
    // When the browser hung up, such as for a cancelled upload, nothing is wrong.
    if (!request.signal.aborted) console.error(error);
    return json({ error: 'Something went wrong on the server.' }, 500);
  }
}
