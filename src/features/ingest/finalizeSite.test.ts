import { describe, expect, it } from 'vitest';
import { finalizeSite } from './finalizeSite';
import type { ProjectFile } from './types';

const file = (path: string, content = 'x'): ProjectFile => ({
  path,
  blob: new Blob([content]),
  size: content.length,
  mime: '',
});

const finalize = (...paths: string[]) =>
  finalizeSite('my-site', { files: paths.map((path) => file(path)), warnings: [] });

describe('finalizeSite', () => {
  it('removes the folders that wrap the whole site', () => {
    const site = finalize('my-site/dist/index.html', 'my-site/dist/css/app.css');
    expect(site.files.map((entry) => entry.path)).toEqual(['css/app.css', 'index.html']);
    expect(site.entryPath).toBe('index.html');
    expect(site.totalBytes).toBe(2);
  });

  it('keeps folders when something sits beside them', () => {
    const site = finalize('readme.txt', 'site/index.html');
    expect(site.files.map((entry) => entry.path)).toEqual(['readme.txt', 'site/index.html']);
  });

  it.each([
    ['index.html over index.htm', ['index.htm', 'index.html', 'a.html'], 'index.html'],
    ['index.htm when there is no index.html', ['a.html', 'index.htm'], 'index.htm'],
    ['an upper-case name', ['a.html', 'INDEX.HTML'], 'INDEX.HTML'],
    ['the only page', ['css/a.css', 'pages/home.html', 'x.txt'], 'pages/home.html'],
  ])('starts with %s', (_, paths, expected) => {
    expect(finalize(...paths).entryPath).toBe(expected);
  });

  it('lets the user choose when the start page is unclear, likeliest first', () => {
    const site = finalize('docs/index.html', 'docs/a.html', 'home.html', 'about.html');
    expect(site.entryPath).toBeNull();
    expect(site.entryCandidates).toEqual([
      'about.html',
      'home.html',
      'docs/index.html',
      'docs/a.html',
    ]);
  });

  it('keeps the last copy of a duplicated path, with a warning', () => {
    const site = finalizeSite('s', {
      files: [file('index.html', 'old'), file('index.html', 'newer')],
      warnings: [],
    });
    expect(site.files).toHaveLength(1);
    expect(site.totalBytes).toBe(5);
    expect(site.warnings[0]!.paths).toEqual(['index.html']);
  });

  it('lists unusual file types but keeps them', () => {
    const site = finalize('index.html', 'contact.php', 'LICENSE', '.htaccess');
    expect(site.files).toHaveLength(4);
    expect(site.warnings.map((warning) => warning.paths)).toEqual([['contact.php']]);
  });

  it('refuses a site without any HTML page', () => {
    expect(() => finalize('app.css')).toThrow(/has no HTML page/);
    expect(() => finalize()).toThrow(/has no HTML page/);
  });
});
