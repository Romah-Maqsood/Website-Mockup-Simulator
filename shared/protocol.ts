// Messages between the simulator app and the preview host's bridge page.
//
// Only the app asks; the bridge only answers, over a private MessageChannel
// port sent with each request. The app must never treat anything from the
// preview origin as a command, because uploaded websites run on that origin too.

export interface SiteFile {
  path: string;
  blob: Blob;
  mime: string;
}

export type BridgeRequest =
  /** Checks that the bridge is running. */
  | { type: 'hello' }
  /** Gets the file server ready and reports whether it already has this website. */
  | { type: 'prepare'; contentId: string }
  | { type: 'store'; contentId: string; files: SiteFile[] }
  /** Deletes every stored website that isn't listed. */
  | { type: 'prune'; keep: string[] };

export type BridgeReply =
  | { type: 'progress'; fraction: number }
  | { type: 'done'; stored: boolean }
  | { type: 'failed'; reason: 'storage-full' | 'unexpected' };

const CONTENT_ID = /^[\w-]{1,64}$/;

const isContentId = (value: unknown): value is string =>
  typeof value === 'string' && CONTENT_ID.test(value);

function isSiteFile(value: unknown): value is SiteFile {
  const file = value as Partial<SiteFile> | null;
  return (
    typeof file?.path === 'string' && typeof file.mime === 'string' && file.blob instanceof Blob
  );
}

/** Checks a received message completely, so the bridge never acts on malformed data. */
export function isBridgeRequest(value: unknown): value is BridgeRequest {
  if (typeof value !== 'object' || value === null) return false;
  const message = value as Record<string, unknown>;
  switch (message.type) {
    case 'hello':
      return true;
    case 'prepare':
      return isContentId(message.contentId);
    case 'store':
      return (
        isContentId(message.contentId) &&
        Array.isArray(message.files) &&
        message.files.every(isSiteFile)
      );
    case 'prune':
      return Array.isArray(message.keep) && message.keep.every(isContentId);
    default:
      return false;
  }
}
