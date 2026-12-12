import { encodePath } from './sitePath.ts';

// Answers requests for uploaded websites the way a simple web host would. Used
// by the Service Worker for your own projects and by the server for shared ones.

export interface FoundFile {
  contentType: string;
  size: () => number | Promise<number>;
  /** The contents, or just one part of them. */
  body: (part?: {
    offset: number;
    length: number;
  }) => Promise<ReadableStream | Blob | string | null>;
}

export interface Website {
  /** The address path of the website's folder, without a slash at the end. */
  base: string;
  find: (path: string) => Promise<FoundFile | undefined>;
}

const escapeHtml = (text: string) =>
  text.replace(/[&<>"']/g, (character) => `&#${character.charCodeAt(0)};`);

/** A plain page with a message. */
export function messagePage(status: number, title: string, detail: string): Response {
  return new Response(
    `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width">
<title>${escapeHtml(title)}</title>
<style>
  body { display: grid; place-content: center; min-height: 100vh; margin: 0; padding: 24px;
    box-sizing: border-box; background: #f7f7f8; color: #15171a; text-align: center;
    font: 15px/1.5 system-ui, sans-serif; overflow-wrap: anywhere; }
  h1 { margin: 0 0 8px; font-size: 20px; }
  p { margin: 0; color: #5f6672; }
</style>
<h1>${escapeHtml(title)}</h1>
<p>${escapeHtml(detail)}</p>
</html>`,
    { status, headers: { 'Content-Type': 'text/html; charset=utf-8' } },
  );
}

/** Finds the file for a path, with the conveniences web hosts offer. */
async function resolve(
  { base, find }: Website,
  path: string,
): Promise<{ file: FoundFile } | { redirect: string } | null> {
  if (path === '' || path.endsWith('/')) {
    const file = (await find(`${path}index.html`)) ?? (await find(`${path}index.htm`));
    return file ? { file } : null;
  }
  const file = (await find(path)) ?? (await find(`${path}.html`));
  if (file) return { file };
  // A folder: add the slash, or the page's relative links would be wrong.
  const index = (await find(`${path}/index.html`)) ?? (await find(`${path}/index.htm`));
  return index ? { redirect: `${base}/${encodePath(path)}/` } : null;
}

/** Serves part of a file. Browsers need this to play and seek video and audio. */
async function partOf(file: FoundFile, range: string): Promise<Response | null> {
  const match = /^bytes=(\d*)-(\d*)$/.exec(range);
  if (!match || (match[1] === '' && match[2] === '')) return null;

  const size = await file.size();
  const last = size - 1;
  // "bytes=-500" means the last 500 bytes.
  const start = match[1] === '' ? Math.max(0, size - Number(match[2])) : Number(match[1]);
  const end = match[1] === '' || match[2] === '' ? last : Math.min(last, Number(match[2]));
  if (start > end) {
    return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${size}` } });
  }
  const length = end - start + 1;
  return new Response(await file.body({ offset: start, length }), {
    status: 206,
    headers: {
      'Content-Type': file.contentType,
      'Content-Range': `bytes ${start}-${end}/${size}`,
      'Content-Length': String(length),
      'Accept-Ranges': 'bytes',
    },
  });
}

/** Answers a request for a path in a website. Undefined means the slash after the folder is missing. */
export async function serveFile(
  request: Request,
  website: Website,
  path: string | undefined,
): Promise<Response> {
  const url = new URL(request.url);
  const redirectTo = (pathname: string) =>
    Response.redirect(`${url.origin}${pathname}${url.search}`, 302);
  if (path === undefined) return redirectTo(`${website.base}/`);

  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return messagePage(
      405,
      'This needs a real server',
      'Forms and other requests that send data can’t be processed in a preview.',
    );
  }

  const found = await resolve(website, path);
  if (!found) {
    return messagePage(404, 'Page not found', `“${path || '/'}” isn’t part of this website.`);
  }
  if ('redirect' in found) return redirectTo(found.redirect);

  const { file } = found;
  const range = request.headers.get('range');
  return (
    (range && (await partOf(file, range))) ||
    new Response(await file.body(), {
      headers: { 'Content-Type': file.contentType, 'Accept-Ranges': 'bytes' },
    })
  );
}
