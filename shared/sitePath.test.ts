import { describe, expect, it } from 'vitest';
import { parseSharedPath, parseSitePath, sharedPath, sitePath } from './sitePath.ts';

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

describe('shared websites', () => {
  it('builds addresses that can be read back', () => {
    const address = sharedPath('visit-1', 'project_2', 'über uns/a#b.html');
    expect(parseSharedPath(address)).toEqual({
      visitId: 'visit-1',
      projectId: 'project_2',
      path: 'über uns/a#b.html',
    });
  });

  it('never mistakes one kind of address for the other', () => {
    expect(parseSharedPath('/p/site/index.html')).toBeNull();
    expect(parseSitePath('/s/visit/project/index.html')).toBeNull();
    expect(parseSharedPath('/s/visit')).toBeNull();
  });
});
