// @vitest-environment node
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import type { ShareLink, TicketReply, VisitReply } from '../../shared/shareLinks.ts';
import { openLocalDatabase } from '../local/localDatabase.ts';
import { openLocalFiles } from '../local/localFiles.ts';
import { LOGIN_WINDOW_MS, MAX_LOGIN_ATTEMPTS, SESSION_MS } from './adminAuth.ts';
import type { ServerEnv } from './env.ts';
import { handleRequest } from './server.ts';
import { TICKET_MS, VISIT_MS } from './visits.ts';

const APP = 'http://app.test';
const PREVIEW = 'http://preview.test';
const PASSPHRASE = 'correct horse battery';
const NOW = 1_800_000_000_000;
const DAY = 24 * 60 * 60 * 1000;

const folder = mkdtempSync(join(tmpdir(), 'server-test-'));
afterAll(() => rmSync(folder, { recursive: true, force: true }));

let env: ServerEnv;
let now: number;
beforeEach(() => {
  now = NOW;
  env = {
    db: openLocalDatabase(':memory:').db,
    files: openLocalFiles(mkdtempSync(join(folder, 'files-'))),
    adminPassphrase: PASSPHRASE,
    appOrigin: APP,
    previewOrigin: PREVIEW,
  };
});

interface Options {
  method?: string;
  body?: unknown;
  headers?: Record<string, string>;
  cookie?: string | undefined;
}

async function send(address: string, { method, body, headers, cookie }: Options = {}) {
  const text = body === undefined || typeof body === 'string' ? body : JSON.stringify(body);
  const request = new Request(address, {
    method: method ?? (text === undefined ? 'GET' : 'POST'),
    body: text,
    headers: {
      'CF-Connecting-IP': '203.0.113.7',
      ...(text !== undefined && { 'Content-Length': String(Buffer.byteLength(text)) }),
      ...(cookie && { Cookie: cookie }),
      ...headers,
    },
  });
  const response = await handleRequest(request, env, now);
  if (!response) throw new Error(`Not handled: ${address}`);
  return response;
}

/** A request made by the app itself. */
const api = (path: string, options: Options = {}) =>
  send(`${APP}/api/${path}`, { ...options, headers: { Origin: APP, ...options.headers } });

const cookieOf = (response: Response) => response.headers.get('set-cookie')!.split(';')[0]!;

const logIn = async () => cookieOf(await api('admin/login', { body: { passphrase: PASSPHRASE } }));

const SITE = {
  'index.html': '<h1>Home</h1>',
  'css/app.css': 'body{}',
  'über uns/index.html': '<h1>About</h1>',
};

async function share(
  admin: string,
  projectId: string,
  contentId = 'v1',
  site: Record<string, string> = SITE,
) {
  for (const [path, body] of Object.entries(site)) {
    const address = path.split('/').map(encodeURIComponent).join('/');
    const response = await api(`admin/projects/${projectId}/${contentId}/files/${address}`, {
      method: 'PUT',
      body,
      cookie: admin,
      headers: { 'Content-Type': path.endsWith('.css') ? 'text/css' : 'text/html; charset=utf-8' },
    });
    expect(response.status).toBe(204);
  }
  return api(`admin/projects/${projectId}/${contentId}/publish`, {
    body: { entryPath: 'index.html', fileCount: Object.keys(site).length },
    cookie: admin,
  });
}

async function createLink(admin: string, changes = {}): Promise<ShareLink> {
  const response = await api('admin/links', {
    cookie: admin,
    body: {
      name: 'Shop',
      password: null,
      expiresAt: now + DAY,
      allowedConcepts: [{ projectId: 'a', name: 'Concept A' }],
      maxViews: null,
      ...changes,
    },
  });
  expect(response.status).toBe(201);
  return (await response.json()) as ShareLink;
}

async function visit(token: string, options: { password?: string; cookie?: string } = {}) {
  const { password, cookie } = options;
  const response = await api('visit', { body: { token, password }, cookie });
  return { response, reply: (await response.clone().json()) as VisitReply };
}

async function getTicket(token: string, cookie: string) {
  const response = await api('visit/ticket', { body: { token }, cookie });
  expect(response.status).toBe(200);
  return ((await response.json()) as TicketReply).ticket;
}

/** Opens a link the way the client page does, up to the first page of the website. */
async function openSite(token: string, projectId = 'a') {
  const { response: opened, reply } = await visit(token);
  if (reply.status !== 'granted') throw new Error(reply.status);
  const visitCookie = cookieOf(opened);
  const ticket = await getTicket(token, visitCookie);
  const response = await send(`${PREVIEW}/enter?ticket=${ticket}&project=${projectId}`);
  expect(response.status).toBe(302);
  const address = response.headers.get('location')!;
  return {
    address,
    folder: new URL('.', address).href,
    cookie: cookieOf(response),
    reply,
    ticket,
    visitCookie,
  };
}

describe('admin login', () => {
  it('lets only the right passphrase in, with a protected cookie', async () => {
    expect((await api('admin/session')).status).toBe(401);
    expect((await api('admin/login', { body: { passphrase: 'wrong' } })).status).toBe(401);
    const response = await api('admin/login', { body: { passphrase: PASSPHRASE } });
    expect(response.headers.get('set-cookie')).toMatch(
      /^__Host-admin=.+; Path=\/; .*HttpOnly; Secure; SameSite=Strict$/,
    );
    expect((await api('admin/session', { cookie: cookieOf(response) })).status).toBe(204);
  });

  it('protects every admin address', async () => {
    for (const [method, path] of [
      ['GET', 'links'],
      ['POST', 'links'],
      ['GET', 'projects'],
      ['PUT', 'projects/a/v1/files/index.html'],
      ['DELETE', 'projects/a'],
      ['GET', 'nothing'],
    ] as const) {
      const response = await api(`admin/${path}`, { method, cookie: '__Host-admin=made-up' });
      expect(response.status).toBe(401);
    }
  });

  it('ends sessions on logout, after a while, and when the passphrase changes', async () => {
    const first = await logIn();
    await api('admin/logout', { method: 'POST', cookie: first });
    expect((await api('admin/session', { cookie: first })).status).toBe(401);

    const second = await logIn();
    now += SESSION_MS;
    expect((await api('admin/session', { cookie: second })).status).toBe(401);

    const third = await logIn();
    env.adminPassphrase = 'another long passphrase';
    expect((await api('admin/session', { cookie: third })).status).toBe(401);
  });

  it('stops guessing, per connection, until the waiting time is over', async () => {
    const guess = (ip: string, passphrase = 'wrong') =>
      api('admin/login', { body: { passphrase }, headers: { 'CF-Connecting-IP': ip } });
    const statuses = await Promise.all(
      Array.from({ length: MAX_LOGIN_ATTEMPTS + 3 }, async (_, index) => {
        return (await guess(`2001:db8:1:2::${index}`)).status;
      }),
    );
    expect(statuses.filter((status) => status === 401)).toHaveLength(MAX_LOGIN_ATTEMPTS);
    expect((await guess('2001:db8:1:2::ff', PASSPHRASE)).status).toBe(429);
    expect((await guess('203.0.113.9', PASSPHRASE)).status).toBe(204);
    now += LOGIN_WINDOW_MS;
    expect((await guess('2001:db8:1:2::ff', PASSPHRASE)).status).toBe(204);
  });

  it.each(['', 'short'])('stays off with the passphrase %j', async (adminPassphrase) => {
    env.adminPassphrase = adminPassphrase;
    const response = await api('admin/login', { body: { passphrase: adminPassphrase } });
    expect(response.status).toBe(503);
  });
});

describe('requests from other origins', () => {
  it('refuses uploaded websites, even with the admin’s cookie', async () => {
    const cookie = await logIn();
    const headers = { Origin: PREVIEW };
    const body = {};
    expect((await api('admin/links', { cookie, headers })).status).toBe(403);
    expect((await api('admin/links', { cookie, headers, body })).status).toBe(403);
    expect((await send(`${APP}/api/admin/links`, { cookie, body })).status).toBe(403);
  });

  it('keeps the two origins’ jobs apart', async () => {
    const ask = (address: string) => handleRequest(new Request(address), env, now);
    expect(await ask(`${PREVIEW}/api/admin/session`)).toBeNull();
    expect(await ask(`${APP}/s/visit/a/index.html`)).toBeNull();
    expect(await ask(`${APP}/`)).toBeNull();
    expect(await ask(`${PREVIEW}/bridge.html`)).toBeNull();
  });
});

describe('sharing projects', () => {
  it('publishes only complete uploads', async () => {
    const admin = await logIn();
    expect((await share(admin, 'a')).status).toBe(200);
    const publish = (body: object) => api('admin/projects/a/v1/publish', { cookie: admin, body });
    expect((await publish({ entryPath: 'index.html', fileCount: 4 })).status).toBe(409);
    expect((await publish({ entryPath: 'no.html', fileCount: 3 })).status).toBe(409);
    const list = await (await api('admin/projects', { cookie: admin })).json();
    expect(list).toEqual([
      expect.objectContaining({ projectId: 'a', contentId: 'v1', fileCount: 3 }),
    ]);
  });

  it('refuses file addresses that could reach another project', async () => {
    const admin = await logIn();
    for (const path of ['..%2F..%2Fb%2Fv1%2Findex.html', 'a%5Cb.html', '%2Fetc', 'x%00.html']) {
      const response = await api(`admin/projects/a/v1/files/${path}`, {
        method: 'PUT',
        body: 'x',
        cookie: admin,
      });
      expect(response.status).toBe(400);
    }
  });

  it('refuses files that are too large for Cloudflare', async () => {
    const response = await api('admin/projects/a/v1/files/film.mp4', {
      method: 'PUT',
      body: 'x',
      cookie: await logIn(),
      headers: { 'Content-Length': String(101 * 1000 * 1000) },
    });
    expect(response.status).toBe(413);
  });

  it('won’t create a link to something that isn’t uploaded', async () => {
    const response = await api('admin/links', {
      cookie: await logIn(),
      body: {
        name: 'Shop',
        password: null,
        expiresAt: now + DAY,
        allowedConcepts: [{ projectId: 'a', name: 'Concept A' }],
        maxViews: null,
      },
    });
    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({ error: expect.stringContaining('Concept A') });
  });
});

describe('opening a client link', () => {
  it('shows the website: pages, files, folders and root-relative addresses', async () => {
    const admin = await logIn();
    await share(admin, 'a');
    const { address, folder, cookie } = await openSite((await createLink(admin)).token);

    const page = await send(address, { cookie });
    expect(await page.text()).toBe('<h1>Home</h1>');
    expect(page.headers.get('cache-control')).toBe('no-store');
    expect(page.headers.get('content-security-policy')).toBe(`frame-ancestors 'self' ${APP}`);

    const css = await send(`${folder}css/app.css`, { cookie, headers: { Range: 'bytes=0-3' } });
    expect([css.status, css.headers.get('content-type'), await css.text()]).toEqual([
      206,
      'text/css',
      'body',
    ]);
    expect(await (await send(`${folder}über uns/`, { cookie })).text()).toContain('About');
    expect((await send(`${folder}missing.html`, { cookie })).status).toBe(404);

    const fromRoot = await send(`${PREVIEW}/css/app.css?v=1`, { headers: { Referer: address } });
    expect(fromRoot.status).toBe(307);
    expect(fromRoot.headers.get('location')).toBe(`${folder}css/app.css?v=1`);
  });

  it('refuses a forwarded address: files need the cookie, and tickets work once', async () => {
    const admin = await logIn();
    await share(admin, 'a');
    const { token } = await createLink(admin);
    const { address, ticket, visitCookie } = await openSite(token);
    expect((await send(address)).status).toBe(403);
    expect((await send(address, { cookie: 'files=made-up' })).status).toBe(403);

    expect((await send(`${PREVIEW}/enter?ticket=${ticket}&project=a`)).status).toBe(403);

    const other = await getTicket(token, visitCookie);
    now += TICKET_MS;
    expect((await send(`${PREVIEW}/enter?ticket=${other}&project=a`)).status).toBe(403);
  });

  it('shows only the allowed concepts', async () => {
    const admin = await logIn();
    await share(admin, 'a');
    await share(admin, 'b');
    const { address, cookie, reply } = await openSite((await createLink(admin)).token);
    expect(reply).toMatchObject({
      name: 'Shop',
      concepts: [{ projectId: 'a', name: 'Concept A' }],
    });
    expect((await send(address.replace('/a/', '/b/'), { cookie })).status).toBe(403);
  });

  it('stops at once when the link is revoked or expires, or the visit ends', async () => {
    const admin = await logIn();
    await share(admin, 'a');
    const statusAfter = async (change: (token: string) => unknown, expiresAt = now + DAY) => {
      const start = now;
      const { token } = await createLink(admin, { expiresAt });
      const { address, cookie } = await openSite(token);
      expect((await send(address, { cookie })).status).toBe(200);
      await change(token);
      const { status } = await send(address, { cookie });
      now = start;
      return status;
    };
    const revoke = (token: string) =>
      api(`admin/links/${token}/revoke`, { method: 'POST', cookie: admin });
    expect(await statusAfter(revoke)).toBe(403);
    expect(await statusAfter(() => (now += 1000), now + 1000)).toBe(403);
    expect(await statusAfter(() => (now += VISIT_MS))).toBe(403);
  });

  it('refuses Service Workers, which could outlive the link', async () => {
    const admin = await logIn();
    await share(admin, 'a');
    const { address, cookie } = await openSite((await createLink(admin)).token);
    const headers = { 'Service-Worker': 'script' };
    expect((await send(address, { cookie, headers })).status).toBe(403);
  });

  it('counts one view per visit, not per reload', async () => {
    const admin = await logIn();
    await share(admin, 'a');
    const { token } = await createLink(admin, { password: 'secret-1', maxViews: 1 });
    expect((await visit(token)).reply).toEqual({ status: 'password-required' });

    const first = await visit(token, { password: 'secret-1' });
    expect(first.reply.status).toBe('granted');
    const cookie = cookieOf(first.response);
    expect((await visit(token, { cookie })).reply.status).toBe('granted');
    expect((await visit(token, { password: 'secret-1' })).reply).toEqual({ status: 'denied' });

    const [link] = (await (await api('admin/links', { cookie: admin })).json()) as ShareLink[];
    expect(link!.currentViews).toBe(1);
    const log = await (await api(`admin/links/${token}/log`, { cookie: admin })).json();
    expect(log).toEqual([{ at: NOW, ip: '203.0.113.7', outcome: 'granted' }]);

    await api(`admin/links/${token}/revoke`, { method: 'POST', cookie: admin });
    expect((await visit(token, { cookie })).reply).toEqual({ status: 'denied' });
  });

  it('never counts a view for a page that’s only left open', async () => {
    const admin = await logIn();
    await share(admin, 'a');
    const { token } = await createLink(admin);
    const ask = async (path: string, cookie?: string) =>
      (await api(`visit/${path}`, { body: { token }, cookie })).status;
    expect(await ask('check')).toBe(403);
    expect(await ask('ticket')).toBe(403);

    const { visitCookie } = await openSite(token);
    expect(await ask('check', visitCookie)).toBe(204);
    now += VISIT_MS;
    expect(await ask('check', visitCookie)).toBe(403);
    expect(await ask('ticket', visitCookie)).toBe(403);
    const [link] = (await (await api('admin/links', { cookie: await logIn() })).json()) as [
      ShareLink,
    ];
    expect(link.currentViews).toBe(1);
  });

  it('gives the same answer whatever the reason for refusing', async () => {
    const admin = await logIn();
    await share(admin, 'a');
    const { token } = await createLink(admin, { password: 'secret-1' });
    const answers = [
      await visit(token, { password: 'wrong' }),
      await visit(crypto.randomUUID()),
      await visit('nonsense'),
    ];
    for (const { response, reply } of answers) {
      expect(response.status).toBe(403);
      expect(reply).toEqual({ status: 'denied' });
    }
  });

  it('switches to a newer upload and deletes the old files', async () => {
    const admin = await logIn();
    await share(admin, 'a');
    const { address, cookie } = await openSite((await createLink(admin)).token);
    await share(admin, 'a', 'v2', { 'index.html': 'New' });
    expect(await (await send(address, { cookie })).text()).toBe('New');
    const { objects } = await env.files.list({ prefix: 'a/' });
    expect(objects.map((file) => file.key)).toEqual(['a/v2/index.html']);

    await api('admin/projects/a', { method: 'DELETE', cookie: admin });
    expect((await send(address, { cookie })).status).toBe(403);
    expect((await env.files.list({ prefix: 'a/' })).objects).toEqual([]);
  });
});
