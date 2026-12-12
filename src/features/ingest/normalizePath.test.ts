import { describe, expect, it } from 'vitest';
import { MAX_PATH_LENGTH } from '../../../shared/limits';
import { isJunkPath, normalizePath } from './normalizePath';

describe('normalizePath', () => {
  it.each([
    ['css/app.css', 'css/app.css'],
    ['css\\img\\a.png', 'css/img/a.png'],
    ['/index.html', 'index.html'],
    ['//server/share.html', 'server/share.html'],
    ['C:\\site\\index.html', 'site/index.html'],
    ['/C:/site/index.html', 'site/index.html'],
    ['./a/./b.html', 'a/b.html'],
    ['a//b.html', 'a/b.html'],
    ['a/../b.html', 'b.html'],
    ['..hidden/file..txt', '..hidden/file..txt'],
    ['ünï/página.html', 'ünï/página.html'],
  ])('cleans %j', (raw, path) => {
    expect(normalizePath(raw)).toEqual({ ok: true, path });
  });

  it.each([
    '../evil.html',
    '..\\evil.html',
    'a/../../evil.html',
    '/../evil.html',
    'C:\\..\\evil.html',
    'a/..\\../evil.html',
    '..',
    'index.html\0.png',
  ])('refuses %j', (raw) => {
    expect(normalizePath(raw)).toEqual({ ok: false, reason: 'unsafe' });
  });

  it('reports empty and over-long paths', () => {
    expect(normalizePath('./')).toEqual({ ok: false, reason: 'empty' });
    expect(normalizePath('a'.repeat(MAX_PATH_LENGTH)).ok).toBe(true);
    expect(normalizePath('a'.repeat(MAX_PATH_LENGTH + 1))).toEqual({
      ok: false,
      reason: 'too-long',
    });
  });
});

describe('isJunkPath', () => {
  it.each(['__MACOSX/._index.html', 'img/.DS_Store', 'Thumbs.db', '.git/config', 'a/.git/HEAD'])(
    'ignores %s',
    (path) => expect(isJunkPath(path)).toBe(true),
  );

  it.each(['.gitignore', 'git/index.html', '.well-known/security.txt'])('keeps %s', (path) =>
    expect(isJunkPath(path)).toBe(false),
  );
});
