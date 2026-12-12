import { describe, expect, it } from 'vitest';
import { checkShareLinkInput, expiryAfter, isToken, SHARE_LIMITS, statusOf } from './shareLinks.ts';

const NOW = 1_800_000_000_000;

const valid = {
  name: 'Shop redesign',
  password: 'secret-1',
  expiresAt: expiryAfter(2, 'days', NOW),
  allowedConcepts: [{ projectId: 'a-1', name: 'Concept A' }],
  maxViews: 5,
};

describe('checkShareLinkInput', () => {
  it('accepts valid details and tidies them', () => {
    const result = checkShareLinkInput({ ...valid, name: '  Shop redesign ', extra: 1 }, NOW);
    expect(result).toEqual({ ok: true, input: valid });
  });

  it('allows no password and no access limit', () => {
    expect(checkShareLinkInput({ ...valid, password: null, maxViews: null }, NOW).ok).toBe(true);
  });

  it.each([
    ['an empty name', { name: '  ' }, /project name/],
    ['a name that is too long', { name: 'x'.repeat(81) }, /project name/],
    ['an empty password', { password: '' }, /password/],
    ['a short password', { password: '12345' }, /password/],
    ['a missing password field', { password: undefined }, /password/],
    ['an expiry in the past', { expiresAt: NOW }, /future/],
    ['an expiry that isn’t a number', { expiresAt: '2030-01-01' }, /future/],
    ['an endless link', { expiresAt: NOW + SHARE_LIMITS.expiryMs + 1 }, /one year/],
    ['no concepts', { allowedConcepts: [] }, /at least one/],
    [
      'a concept twice',
      { allowedConcepts: [...valid.allowedConcepts, ...valid.allowedConcepts] },
      /valid/,
    ],
    ['a strange concept id', { allowedConcepts: [{ projectId: '../x', name: 'A' }] }, /valid/],
    ['a limit of zero', { maxViews: 0 }, /limit/],
    ['a fractional limit', { maxViews: 1.5 }, /limit/],
  ])('refuses %s', (_, change, reason) => {
    expect(checkShareLinkInput({ ...valid, ...change }, NOW)).toEqual({
      ok: false,
      reason: expect.stringMatching(reason),
    });
  });

  it('refuses anything that isn’t an object', () => {
    expect(checkShareLinkInput(null, NOW).ok).toBe(false);
    expect(checkShareLinkInput('link', NOW).ok).toBe(false);
  });
});

describe('statusOf', () => {
  const link = { revoked: false, expiresAt: NOW + 1, maxViews: 2, currentViews: 1 };

  it('reports why a link no longer works', () => {
    expect(statusOf(link, NOW)).toBe('active');
    expect(statusOf(link, NOW + 1)).toBe('expired');
    expect(statusOf({ ...link, currentViews: 2 }, NOW)).toBe('used-up');
    expect(statusOf({ ...link, maxViews: null, currentViews: 99 }, NOW)).toBe('active');
    expect(statusOf({ ...link, revoked: true }, NOW + 1)).toBe('revoked');
  });
});

describe('expiryAfter and isToken', () => {
  it('adds hours and days', () => {
    expect(expiryAfter(3, 'hours', 0)).toBe(10_800_000);
    expect(expiryAfter(2, 'days', 0)).toBe(172_800_000);
  });

  it('recognises tokens', () => {
    expect(isToken(crypto.randomUUID())).toBe(true);
    for (const value of ['', 'abc', null, `${crypto.randomUUID()}x`]) {
      expect(isToken(value)).toBe(false);
    }
  });
});
