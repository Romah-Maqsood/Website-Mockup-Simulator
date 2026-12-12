import { parseSitePath, sitePath } from '../../shared/sitePath';

// Answers requests for uploaded websites the way a simple web host would.

export type FindFile = (contentId: string, path: string) => Promise<Response | undefined>;

const escapeHtml = (text: string) =>
  text.replace(/[&<>"']/g, (character) => `&#${character.charCodeAt(0)};`);

function messagePage(status: number, title: string, detail: string): Response {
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
  contentId: string,
  path: string,
  find: FindFile,
): Promise<{ file: Response } | { redirect: string } | null> {
  if (path === '' || path.endsWith('/')) {
    for (const name of ['index.html', 'index.htm']) {
      const file = await find(contentId, path + name);
      if (file) return { file };
    }
    return null;
  }
  const file = (await find(contentId, path)) ?? (await find(contentId, `${path}.html`));
  if (file) return { file };
  // A folder: add the slash, or the page's relative links would be wrong.
  const index =
    (await find(contentId, `${path}/index.html`)) ?? (await find(contentId, `${path}/index.htm`));
  return index ? { redirect: `${sitePath(contentId, path)}/` } : null;
}

/** Serves part of a file. Browsers need this to play and seek video and audio. */
async function partOf(file: Response, range: string): Promise<Response> {
  const match = /^bytes=(\d*)-(\d*)$/.exec(range);
  if (!match || (match[1] === '' && match[2] === '')) return file;

  const blob = await file.blob();
  const last = blob.size - 1;
  // "bytes=-500" means the last 500 bytes.
  const start = match[1] === '' ? Math.max(0, blob.size - Number(match[2])) : Number(match[1]);
  const end = match[1] === '' || match[2] === '' ? last : Math.min(last, Number(match[2]));

  const headers = new Headers(file.headers);
  headers.set('Accept-Ranges', 'bytes');
  if (start > end) {
    headers.set('Content-Range', `bytes */${blob.size}`);
    return new Response(null, { status: 416, headers });
  }
  headers.set('Content-Range', `bytes ${start}-${end}/${blob.size}`);
  headers.set('Content-Length', String(end - start + 1));
  return new Response(blob.slice(start, end + 1), { status: 206, headers });
}

/** Answers a request for an address under /p/. */
export async function serveFile(request: Request, find: FindFile): Promise<Response> {
  const url = new URL(request.url);
  const target = parseSitePath(url.pathname);
  if (!target) return new Response('Not found', { status: 404 });
  const { contentId, path } = target;

  const redirectTo = (pathname: string) =>
    Response.redirect(`${url.origin}${pathname}${url.search}`, 302);
  if (path === undefined) return redirectTo(`${url.pathname}/`);

  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return messagePage(
      405,
      'This needs a real server',
      'Forms and other requests that send data can’t be processed in a preview.',
    );
  }

  const found = await resolve(contentId, path, find);
  if (!found) {
    return messagePage(404, 'Page not found', `“${path || '/'}” isn’t part of this website.`);
  }
  if ('redirect' in found) return redirectTo(found.redirect);
  const range = request.headers.get('range');
  return range ? partOf(found.file, range) : found.file;
}
