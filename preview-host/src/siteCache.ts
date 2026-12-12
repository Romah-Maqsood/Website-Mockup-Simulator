import { contentType } from '../../shared/contentType';
import { FALLBACK_MIME } from '../../shared/mime';
import type { FoundFile } from '../../shared/serveFile';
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

export async function findFile(contentId: string, path: string): Promise<FoundFile | undefined> {
  // Checked first, because opening a cache creates it.
  if (!(await caches.has(cacheName(contentId)))) return undefined;
  const cache = await caches.open(cacheName(contentId));
  const response = await cache.match(sitePath(contentId, path));
  if (!response) return undefined;

  let blob: Promise<Blob> | undefined;
  const asBlob = () => (blob ??= response.blob());
  return {
    contentType: response.headers.get('Content-Type') ?? FALLBACK_MIME,
    size: async () => (await asBlob()).size,
    body: async (part) =>
      part ? (await asBlob()).slice(part.offset, part.offset + part.length) : response.body,
  };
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
