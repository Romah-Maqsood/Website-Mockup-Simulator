import { sitePath } from '../../shared/sitePath';
import type { SiteFile } from '../../shared/protocol';

// Each website has its own cache, so it can be deleted in one go. The cache
// holds ready-made responses that the Service Worker hands out.

const PREFIX = 'site:';
/** Added last: without it, the website was only partly stored. */
const COMPLETE_MARK = '/stored-completely';
const PARALLEL_WRITES = 16;

const cacheName = (contentId: string) => PREFIX + contentId;

export async function isStored(contentId: string): Promise<boolean> {
  if (!(await caches.has(cacheName(contentId)))) return false;
  const cache = await caches.open(cacheName(contentId));
  return (await cache.match(COMPLETE_MARK)) !== undefined;
}

export async function findFile(contentId: string, path: string): Promise<Response | undefined> {
  // Checked first, because opening a cache creates it.
  if (!(await caches.has(cacheName(contentId)))) return undefined;
  const cache = await caches.open(cacheName(contentId));
  return cache.match(sitePath(contentId, path));
}

const isText = (mime: string) =>
  mime.startsWith('text/') || /^(application|image)\/.*(json|xml)$/.test(mime);

/**
 * Like most web hosts, labels text as UTF-8, unless it isn't: then the page's
 * own declaration decides.
 */
export async function contentType({ blob, mime }: SiteFile): Promise<string> {
  if (!isText(mime)) return mime;
  try {
    new TextDecoder('utf-8', { fatal: true }).decode(await blob.arrayBuffer());
    return `${mime}; charset=utf-8`;
  } catch {
    return mime;
  }
}

export async function storeSite(
  contentId: string,
  files: readonly SiteFile[],
  onProgress: (fraction: number) => void,
): Promise<void> {
  const cache = await caches.open(cacheName(contentId));
  for (let at = 0; at < files.length; at += PARALLEL_WRITES) {
    await Promise.all(
      files.slice(at, at + PARALLEL_WRITES).map(async (file) => {
        const headers = { 'Content-Type': await contentType(file) };
        await cache.put(sitePath(contentId, file.path), new Response(file.blob, { headers }));
      }),
    );
    onProgress(Math.min(1, (at + PARALLEL_WRITES) / files.length));
  }
  await cache.put(COMPLETE_MARK, new Response());
}

/** Deletes every stored website except the ones listed. */
export async function pruneSites(keep: readonly string[]): Promise<void> {
  const kept = new Set(keep.map(cacheName));
  const names = await caches.keys();
  await Promise.all(
    names
      .filter((name) => name.startsWith(PREFIX) && !kept.has(name))
      .map((name) => caches.delete(name)),
  );
}
