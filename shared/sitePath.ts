// Where uploaded websites live on the preview origin: /p/<contentId>/<path>.

const SITE_PATH = /^\/p\/([\w-]{1,64})(?:\/(.*))?$/;

/** The address path of a file. Normalised, as some systems store "é" in two parts. */
export function sitePath(contentId: string, path: string): string {
  return `/p/${contentId}/${path.normalize('NFC').split('/').map(encodeURIComponent).join('/')}`;
}

/** Splits an address path into website and file path, or null if it's something else. */
export function parseSitePath(
  pathname: string,
): { contentId: string; /** Undefined when even the slash is missing. */ path?: string } | null {
  const match = SITE_PATH.exec(pathname);
  if (!match) return null;
  let path = match[2];
  try {
    path = path === undefined ? undefined : decodeURIComponent(path);
  } catch {
    // Malformed escapes: keep as is, which simply won't match any file.
  }
  return { contentId: match[1]!, path };
}
