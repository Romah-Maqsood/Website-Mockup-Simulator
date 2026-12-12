// The preview host's Service Worker: a virtual web server for uploaded
// websites. The files were stored beforehand by the bridge page.
import { serveFile } from '../../shared/serveFile';
import { parseSitePath, sitePath } from '../../shared/sitePath';
import { findFile } from './siteCache';

const worker = self as unknown as ServiceWorkerGlobalScope;

/** The host's own pages. Some hosts drop the ".html" from addresses. */
const OWN_PAGE = /^\/(bridge|404)(\.html)?$/;

/** Shared projects are checked and served by the server, never from here. */
const SHARED = /^\/(s|enter)(\/|$)/;

worker.addEventListener('install', () => void worker.skipWaiting());
worker.addEventListener('activate', (event) => event.waitUntil(worker.clients.claim()));

worker.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (
    url.origin !== worker.location.origin ||
    OWN_PAGE.test(url.pathname) ||
    SHARED.test(url.pathname)
  ) {
    return;
  }
  const target = parseSitePath(url.pathname);
  if (!target) {
    event.respondWith(serveFromRoot(event, url));
    return;
  }
  const { contentId, path } = target;
  const website = {
    base: `/p/${contentId}`,
    find: (file: string) => findFile(contentId, file),
  };
  event.respondWith(serveFile(event.request, website, path));
});

/**
 * Websites often use addresses that start at the root, like "/css/app.css". On
 * their own domain that works; here it has to be sent on to the website's folder.
 */
async function serveFromRoot(event: FetchEvent, url: URL): Promise<Response> {
  const contentId = await findWebsite(event);
  if (contentId === null) return fetch(event.request);
  const path = sitePath(contentId, '') + url.pathname.slice(1);
  // 307 repeats the request unchanged, including forms.
  return Response.redirect(`${url.origin}${path}${url.search}`, 307);
}

const websiteAt = (address: string): string | null =>
  URL.canParse(address) ? (parseSitePath(new URL(address).pathname)?.contentId ?? null) : null;

/** Works out which website a request comes from. */
async function findWebsite(event: FetchEvent): Promise<string | null> {
  const client = event.clientId ? await worker.clients.get(event.clientId) : undefined;
  if (client && OWN_PAGE.test(new URL(client.url).pathname)) return null;
  const cameFrom = [client?.url, event.request.referrer].map((address) =>
    address && URL.canParse(address) ? new URL(address).pathname : '',
  );
  if (cameFrom.some((pathname) => SHARED.test(pathname))) return null;
  const known = (client && websiteAt(client.url)) ?? websiteAt(event.request.referrer);
  if (known) return known;

  // Some requests don't say where they come from. With one website open, it's that one.
  const pages = await worker.clients.matchAll({ type: 'window' });
  const open = new Set(pages.map((page) => websiteAt(page.url)).filter((id) => id !== null));
  return open.size === 1 ? [...open][0]! : null;
}
