import { describe, expect, it } from 'vitest';
import { parseSitePath, sitePath } from './sitePath';

describe('sitePath', () => {
  it.each(['index.html', 'img/a b.png', 'página/ñ.html', 'a#b?c%d.html', 'blog/'])(
    'survives a round trip for %s',
    (path) => {
      const url = new URL(sitePath('id-1', path), 'http://localhost');
      expect(url.search + url.hash).toBe('');
      expect(parseSitePath(url.pathname)).toEqual({ contentId: 'id-1', path });
    },
  );

  it('treats both ways of writing an accent as the same file', () => {
    expect(sitePath('id', 'cafe\u0301.html')).toBe(sitePath('id', 'caf\u00e9.html'));
  });

  it('tells websites from other addresses', () => {
    expect(parseSitePath('/css/app.css')).toBeNull();
    expect(parseSitePath('/p/')).toBeNull();
    expect(parseSitePath('/p/id')).toEqual({ contentId: 'id', path: undefined });
    expect(parseSitePath('/p/id/%E0%A4%A')).toEqual({ contentId: 'id', path: '%E0%A4%A' });
  });
});
