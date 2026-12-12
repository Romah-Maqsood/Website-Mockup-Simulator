// @vitest-environment node
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { openLocalDatabase } from './localDatabase.ts';

const folder = mkdtempSync(join(tmpdir(), 'local-database-'));
afterAll(() => rmSync(folder, { recursive: true, force: true }));

const insert = `INSERT INTO share_links (token, name, expires_at, created_at) VALUES (?, 'x', 1, 1)`;

describe('openLocalDatabase', () => {
  it('keeps its contents, and applies each migration only once', async () => {
    const path = join(folder, 'test.sqlite');
    const first = openLocalDatabase(path);
    await first.db.prepare(insert).bind('a').run();
    first.close();

    const second = openLocalDatabase(path);
    expect(await second.db.prepare('SELECT token FROM share_links').first()).toEqual({
      token: 'a',
    });
    second.close();
  });

  it('undoes a whole batch when one part fails', async () => {
    const { db, close } = openLocalDatabase(':memory:');
    const add = db.prepare(insert).bind('a');
    await expect(db.batch([add, add])).rejects.toThrow(/UNIQUE/);
    expect((await db.prepare('SELECT * FROM share_links').all()).results).toEqual([]);
    close();
  });
});
