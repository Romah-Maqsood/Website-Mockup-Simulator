// Addresses of websites on the preview origin:
//   /p/<contentId>/<path>            your own projects, served inside your browser
//   /s/<visitId>/<projectId>/<path>  shared projects, served by the server

const SITE_PATH = /^\/p\/([\w-]{1,64})(?:\/(.*))?$/;
const SHARED_PATH = /^\/s\/([\w-]{1,64})\/([\w-]{1,64})(?:\/(.*))?$/;

/** Makes a file path safe for an address. Normalised, as some systems store "é" in two parts. */
export function encodePath(path: string): string {
  return path.normalize('NFC').split('/').map(encodeURIComponent).join('/');
}

function decodePath(path: string | undefined): string | undefined {
  try {
    return path === undefined ? undefined : decodeURIComponent(path);
  } catch {
    return path; // Malformed escapes: keep as is, which simply won't match any file.
  }
}

/** The address path of a file in one of your own projects. */
export function sitePath(contentId: string, path: string): string {
  return `/p/${contentId}/${encodePath(path)}`;
}

/** Splits an address path into website and file path, or null if it's something else. */
export function parseSitePath(
  pathname: string,
): { contentId: string; /** Undefined when even the slash is missing. */ path?: string } | null {
  const match = SITE_PATH.exec(pathname);
  return match && { contentId: match[1]!, path: decodePath(match[2]) };
}

/** The address path of a file in a shared project. */
export function sharedPath(visitId: string, projectId: string, path: string): string {
  return `/s/${visitId}/${projectId}/${encodePath(path)}`;
}

export function parseSharedPath(
  pathname: string,
): { visitId: string; projectId: string; path?: string } | null {
  const match = SHARED_PATH.exec(pathname);
  return match && { visitId: match[1]!, projectId: match[2]!, path: decodePath(match[3]) };
}
