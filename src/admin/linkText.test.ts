import { describe, expect, it } from 'vitest';
import { SHARE_LIMITS } from '../../shared/shareLinks';
import { addressOf, formatRelative, generatePassword } from './linkText';

describe('linkText', () => {
  it('builds the address to send to a client', () => {
    expect(addressOf('abc')).toBe(`${window.location.origin}/preview?token=abc`);
  });

  it('never rounds a time up', () => {
    const hour = 3_600_000;
    expect(formatRelative(24 * hour * 6.9, 0)).toBe('in 6 days');
    expect(formatRelative(hour * 1.9, 0)).toBe('in 1 hour');
    expect(formatRelative(0, hour * 30)).toBe('30 hours ago');
    expect(formatRelative(5, 0)).toBe('in less than a minute');
    expect(formatRelative(0, 0)).toBe('just now');
  });

  it('generates different passwords the server accepts', () => {
    const passwords = new Set(Array.from({ length: 50 }, generatePassword));
    expect(passwords.size).toBe(50);
    for (const password of passwords) {
      expect(password).toMatch(/^[a-z2-9]+$/);
      expect(password.length).toBeGreaterThanOrEqual(SHARE_LIMITS.passwordMin);
    }
  });
});
