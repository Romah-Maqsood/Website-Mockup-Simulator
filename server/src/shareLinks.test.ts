// @vitest-environment node
import { afterAll, describe, expect, it } from 'vitest';
import { isToken, type ShareLinkInput } from '../../shared/shareLinks.ts';
import {
  ATTEMPTS_WINDOW_MS,
  createShareLink,
  listAccessLog,
  listShareLinks,
  MAX_ATTEMPTS,
  openShareLink,
  revokeShareLink,
} from './shareLinks.ts';
import { openLocalDatabase } from '../local/localDatabase.ts';

const NOW = 1_800_000_000_000;
const IP = '203.0.113.7';

const { db, close } = openLocalDatabase(':memory:');
afterAll(close);

const create = (changes: Partial<ShareLinkInput> = {}, now = NOW) =>
  createShareLink(
    db,
    {
      name: 'Shop',
      password: null,
      expiresAt: NOW + 1000,
      allowedConcepts: [
        { projectId: 'b', name: 'Concept B' },
        { projectId: 'a', name: 'Concept A' },
      ],
      maxViews: null,
      ...changes,
    },
    now,
  );

const open = (token: unknown, password?: unknown, now = NOW) =>
  openShareLink(db, { token, password, ip: IP }, now);

const read = async (token: string) =>
  (await listShareLinks(db)).find((link) => link.token === token)!;

describe('createShareLink', () => {
  it('saves a link under a new token, keeping the order of the concepts', async () => {
    const link = await create({ password: 'secret-1', maxViews: 3 });
    expect(isToken(link.token)).toBe(true);
    expect(await read(link.token)).toEqual(link);
    expect(link).toMatchObject({ hasPassword: true, currentViews: 0, revoked: false });
    expect((await create()).token).not.toBe(link.token);
  });

  it('never reveals the password or its hash', async () => {
    const { token } = await create({ password: 'secret-1' });
    expect(JSON.stringify(await read(token))).not.toMatch(/secret-1|pbkdf2/);
    const row = await db.prepare('SELECT * FROM share_links WHERE token = ?').bind(token).first();
    expect(JSON.stringify(row)).not.toContain('secret-1');
  });

  it('saves nothing when part of it fails', async () => {
    const before = (await listShareLinks(db)).length;
    const twice = { projectId: 'a', name: 'A' };
    await expect(create({ allowedConcepts: [twice, twice] })).rejects.toThrow();
    expect(await listShareLinks(db)).toHaveLength(before);
  });

  it('lists the newest link first', async () => {
    const { token } = await create({}, NOW + 500);
    expect((await listShareLinks(db))[0]!.token).toBe(token);
  });
});

describe('openShareLink', () => {
  it('lets a visitor in, counting and logging the visit', async () => {
    const { token } = await create();
    const result = await open(token);
    expect(result).toMatchObject({
      status: 'granted',
      link: { allowedConcepts: [{ projectId: 'b' }, { projectId: 'a' }], currentViews: 1 },
    });
    expect(await read(token)).toMatchObject({ currentViews: 1, lastAccessedAt: NOW });
    expect(await listAccessLog(db, token)).toEqual([{ at: NOW, ip: IP, outcome: 'granted' }]);
  });

  it.each(['', 'x', null, undefined, 5, "' OR 1=1 --", crypto.randomUUID()])(
    'refuses the unknown token %j',
    async (token) => {
      expect(await open(token)).toEqual({ status: 'denied', reason: 'unknown-token' });
    },
  );

  it('refuses expired and revoked links, without counting', async () => {
    const { token } = await create({ password: 'secret-1' });
    expect(await open(token, 'secret-1', NOW + 1000)).toMatchObject({ reason: 'expired' });
    expect(await revokeShareLink(db, token)).toBe(true);
    expect(await open(token, 'secret-1')).toMatchObject({ reason: 'revoked' });
    expect(await read(token)).toMatchObject({ currentViews: 0, revoked: true });
    expect(await revokeShareLink(db, crypto.randomUUID())).toBe(false);
  });

  it('never exceeds the access limit, even with visitors at the same moment', async () => {
    const { token } = await create({ maxViews: 3 });
    const results = await Promise.all(Array.from({ length: 10 }, () => open(token)));
    expect(results.filter((result) => result.status === 'granted')).toHaveLength(3);
    expect(await open(token)).toEqual({ status: 'denied', reason: 'used-up' });
    expect(await read(token)).toMatchObject({ currentViews: 3 });
    expect(await listAccessLog(db, token)).toHaveLength(3);
  });

  it('asks for the password first, then checks it', async () => {
    const { token } = await create({ password: 'secret-1' });
    expect(await open(token)).toEqual({ status: 'password-required' });
    expect(await open(token, 'wrong')).toEqual({ status: 'denied', reason: 'wrong-password' });
    expect(await open(token, { any: 'thing' })).toMatchObject({ reason: 'wrong-password' });
    expect(await read(token)).toMatchObject({ currentViews: 0 });
    expect(await open(token, 'secret-1')).toMatchObject({ status: 'granted' });
    expect((await listAccessLog(db, token)).map((entry) => entry.outcome)).toEqual([
      'granted',
      'wrong-password',
      'wrong-password',
    ]);
  });

  it('stops guessing, even many guesses at once, until the waiting time is over', async () => {
    const { token } = await create({
      password: 'secret-1',
      expiresAt: NOW + 10 * ATTEMPTS_WINDOW_MS,
    });
    const guesses = await Promise.all(
      Array.from({ length: MAX_ATTEMPTS + 5 }, (_, index) => open(token, `guess-${index}`)),
    );
    const reasons = guesses.map((guess) => guess.status === 'denied' && guess.reason);
    expect(reasons.filter((reason) => reason === 'wrong-password')).toHaveLength(MAX_ATTEMPTS);
    expect(await open(token, 'secret-1')).toMatchObject({ reason: 'too-many-attempts' });
    expect(await open(token, 'secret-1', NOW + ATTEMPTS_WINDOW_MS)).toMatchObject({
      status: 'granted',
    });
  });

  it('starts counting attempts afresh after the right password', async () => {
    const { token } = await create({ password: 'secret-1' });
    for (let visit = 0; visit < MAX_ATTEMPTS + 2; visit += 1) {
      expect(await open(token, 'secret-1')).toMatchObject({ status: 'granted' });
    }
  });
});
