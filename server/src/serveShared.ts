import { FALLBACK_MIME } from '../../shared/mime.ts';
import { messagePage, serveFile, type Website } from '../../shared/serveFile.ts';
import { parseSharedPath, sharedPath } from '../../shared/sitePath.ts';
import type { ServerEnv } from './env.ts';
import { readCookie } from './http.ts';
import { fileKey } from './sharedProjects.ts';
import { findOpenProject, redeemTicket, VISIT_MS } from './visits.ts';

// Serves shared websites on the preview origin, only to visitors who were let in.

const COOKIE = 'files';

const accessDenied = () =>
  messagePage(403, 'Access denied', 'Open the link you were given to see this page.');

/** Adds the rules that apply to everything shared. */
function protect(response: Response, env: ServerEnv): Response {
  const copy = new Response(response.body, response);
  // Browsers must ask again every time, so a revoked link stops working at once.
  copy.headers.set('Cache-Control', 'no-store');
  copy.headers.set('X-Robots-Tag', 'noindex, nofollow');
  copy.headers.set('Referrer-Policy', 'same-origin');
  // Only the client page may show shared websites, not a copy of it elsewhere.
  copy.headers.set('Content-Security-Policy', `frame-ancestors 'self' ${env.appOrigin}`);
  return copy;
}

/** Swaps the ticket from the client page for a cookie, then opens the website. */
async function enter(url: URL, env: ServerEnv, now: number): Promise<Response> {
  const visit = await redeemTicket(env, url.searchParams.get('ticket') ?? '', now);
  if (!visit) return accessDenied();
  const { id: visitId, secret } = visit;
  const projectId = url.searchParams.get('project') ?? '';
  const project = await findOpenProject(env, { visitId, projectId, secret }, now);
  if (!project) return accessDenied();
  return new Response(null, {
    status: 302,
    headers: {
      Location: url.origin + sharedPath(visitId, projectId, project.entryPath),
      // Partitioned: works inside the client page even if the two origins have
      // unrelated domains, and isn't available anywhere else.
      'Set-Cookie':
        `${COOKIE}=${secret}; Path=/s/${visitId}/; Max-Age=${VISIT_MS / 1000}; ` +
        'HttpOnly; Secure; SameSite=None; Partitioned',
    },
  });
}

async function serveWebsite(
  request: Request,
  target: NonNullable<ReturnType<typeof parseSharedPath>>,
  env: ServerEnv,
  now: number,
): Promise<Response> {
  const { visitId, projectId, path } = target;
  // A Service Worker could keep showing its own copy after the link has ended.
  if (request.headers.get('service-worker') === 'script') return accessDenied();

  const secret = readCookie(request, COOKIE);
  const project = secret && (await findOpenProject(env, { visitId, projectId, secret }, now));
  if (!project) return accessDenied();

  const website: Website = {
    base: `/s/${visitId}/${projectId}`,
    find: async (file) => {
      const key = fileKey(projectId, project.contentId, file);
      const found = await env.files.head(key);
      if (!found) return undefined;
      return {
        contentType: found.httpMetadata?.contentType ?? FALLBACK_MIME,
        size: () => found.size,
        body: async (part) => {
          const contents = await env.files.get(key, part ? { range: part } : {});
          return (contents?.body ?? null) as unknown as ReadableStream | null;
        },
      };
    },
  };
  return serveFile(request, website, path);
}

/** Root-relative addresses like "/css/app.css" are sent on to the website they came from. */
function serveFromRoot(request: Request, url: URL): Response | null {
  const referrer = request.headers.get('referer');
  if (!referrer || !URL.canParse(referrer)) return null;
  const from = new URL(referrer);
  const website = from.origin === url.origin ? parseSharedPath(from.pathname) : null;
  if (!website) return null;
  const { visitId, projectId } = website;
  // 307 repeats the request unchanged, including forms.
  return new Response(null, {
    status: 307,
    headers: { Location: `${url.origin}/s/${visitId}/${projectId}${url.pathname}${url.search}` },
  });
}

/** Answers requests to the preview origin. Null means: not something shared. */
export async function serveShared(
  request: Request,
  url: URL,
  env: ServerEnv,
  now: number,
): Promise<Response | null> {
  if (url.pathname === '/enter') return protect(await enter(url, env, now), env);
  const target = parseSharedPath(url.pathname);
  if (target) return protect(await serveWebsite(request, target, env, now), env);
  if (url.pathname.startsWith('/s/')) return protect(accessDenied(), env);
  const redirect = serveFromRoot(request, url);
  return redirect && protect(redirect, env);
}
