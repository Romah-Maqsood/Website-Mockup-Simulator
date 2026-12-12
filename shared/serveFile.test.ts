// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { serveFile, type Website } from './serveFile.ts';
import { parseSitePath } from './sitePath.ts';

const files: Record<string, string> = {
  'index.html': 'home',
  'about.html': 'about',
  'blog/index.html': 'blog',
  'old/index.htm': 'old',
  'img/a b.txt': '0123456789',
};

const website: Website = {
  base: '/p/site',
  find: async (path) => {
    const content = files[path];
    if (content === undefined) return undefined;
    return {
      contentType: 'text/plain',
      size: () => content.length,
      body: async (part) =>
        part ? content.slice(part.offset, part.offset + part.length) : content,
    };
  },
};

const get = (path: string, init?: RequestInit) =>
  serveFile(
    new Request(`http://preview.test${path}`, init),
    website,
    parseSitePath(new URL(path, 'http://preview.test').pathname)!.path,
  );

describe('serveFile', () => {
  it.each([
    ['/p/site/index.html', 'home'],
    ['/p/site/index.html?v=2', 'home'],
    ['/p/site/', 'home'],
    ['/p/site/about', 'about'],
    ['/p/site/blog/', 'blog'],
    ['/p/site/old/', 'old'],
    ['/p/site/img/a%20b.txt', '0123456789'],
  ])('serves %s', async (path, content) => {
    const response = await get(path);
    expect(response.status).toBe(200);
    expect(await response.text()).toBe(content);
  });

  it.each([
    ['/p/site', '/p/site/'],
    ['/p/site/blog?x=1', '/p/site/blog/?x=1'],
  ])('adds the missing slash to %s', async (path, target) => {
    const response = await get(path);
    expect(response.status).toBe(302);
    expect(response.headers.get('location')).toBe(`http://preview.test${target}`);
  });

  it('answers 404 for missing files, without running their names', async () => {
    const response = await get('/p/site/%3Cscript%3Ealert(1)%3C/script%3E');
    expect(response.status).toBe(404);
    expect(await response.text()).not.toContain('<script>');
  });

  it('explains that forms need a server', async () => {
    const response = await get('/p/site/contact.php', { method: 'POST', body: 'a=1' });
    expect(response.status).toBe(405);
    expect(await response.text()).toContain('real server');
  });

  it.each([
    ['bytes=2-4', '234', 'bytes 2-4/10'],
    ['bytes=7-', '789', 'bytes 7-9/10'],
    ['bytes=-3', '789', 'bytes 7-9/10'],
    ['bytes=5-999', '56789', 'bytes 5-9/10'],
  ])('serves part of a file for %s', async (range, content, header) => {
    const response = await get('/p/site/img/a%20b.txt', { headers: { range } });
    expect(response.status).toBe(206);
    expect(response.headers.get('content-range')).toBe(header);
    expect(response.headers.get('content-type')).toBe('text/plain');
    expect(await response.text()).toBe(content);
  });

  it('refuses a part beyond the end, and ignores ranges it doesn’t understand', async () => {
    const ask = (range: string) => get('/p/site/img/a%20b.txt', { headers: { range } });
    expect((await ask('bytes=10-')).status).toBe(416);
    expect((await ask('lines=1-2')).status).toBe(200);
    expect((await ask('bytes=0-1,4-5')).status).toBe(200);
  });
});
