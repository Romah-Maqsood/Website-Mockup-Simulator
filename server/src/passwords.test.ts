// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { hashPassword, verifyPassword } from './passwords.ts';

describe('passwords', () => {
  it('accepts only the right password', async () => {
    const stored = await hashPassword('pässword 1');
    expect(await verifyPassword('pässword 1', stored)).toBe(true);
    expect(await verifyPassword('pässword 2', stored)).toBe(false);
    expect(await verifyPassword('', stored)).toBe(false);
  });

  it('never stores the password, and salts every hash', async () => {
    const [first, second] = await Promise.all([hashPassword('same'), hashPassword('same')]);
    expect(first).not.toContain('same');
    expect(first).not.toBe(second);
  });

  it('stays within the limit of Cloudflare Workers', async () => {
    const iterations = Number((await hashPassword('x')).split('$')[1]);
    expect(iterations).toBeLessThanOrEqual(100_000);
  });

  it('treats both ways of typing an accent as the same', async () => {
    expect(await verifyPassword('é', await hashPassword('é'))).toBe(true);
  });

  it('refuses a hash it doesn’t understand', async () => {
    await expect(verifyPassword('x', 'md5$1$a$b')).rejects.toThrow(/format/);
  });
});
