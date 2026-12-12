// @vitest-environment node
import { beforeEach, describe, expect, it } from 'vitest';
import type { IngestedSite } from '../features/ingest/types';
import { projectRepository as repository } from './projectRepository';
import type { UploadProject } from './types';

function site(contents: Record<string, string>, entryPath: string | null = null): IngestedSite {
  const files = Object.entries(contents).map(([path, text]) => ({
    path,
    blob: new Blob([text]),
    size: text.length,
    mime: 'text/plain',
  }));
  return {
    name: 'site',
    files,
    totalBytes: files.reduce((sum, file) => sum + file.size, 0),
    entryPath,
    entryCandidates: Object.keys(contents).filter((path) => path.endsWith('.html')),
    warnings: [],
  };
}

const read = async (id: string) => (await repository.list()).find((project) => project.id === id);
const pathsOf = async (id: string) => (await repository.listFiles(id)).map((file) => file.path);

describe('projectRepository', () => {
  beforeEach(async () => {
    for (const { id } of await repository.list()) await repository.remove(id);
  });

  it('stores an upload with its file contents', async () => {
    const { id } = await repository.addUpload(
      'Shop',
      site({ 'index.html': 'hello', 'css/app.css': 'a{}' }, 'index.html'),
    );
    expect(await read(id)).toMatchObject({
      kind: 'upload',
      name: 'Shop',
      entryPath: 'index.html',
      fileCount: 2,
      totalBytes: 8,
    });
    const files = await repository.listFiles(id);
    expect(files.map((file) => file.path)).toEqual(['css/app.css', 'index.html']);
    expect(await files[1]!.blob.text()).toBe('hello');
  });

  it('keeps each project’s files apart', async () => {
    const a = await repository.addUpload('A', site({ 'a.html': '' }));
    const b = await repository.addUpload('B', site({ 'b.html': '' }));
    await repository.remove(a.id);
    expect(await pathsOf(a.id)).toEqual([]);
    expect(await pathsOf(b.id)).toEqual(['b.html']);
    expect(await repository.list()).toHaveLength(1);
  });

  it('leaves nothing behind when a save is cancelled or fails', async () => {
    const controller = new AbortController();
    const saving = repository.addUpload('A', site({ 'a.html': '' }), controller.signal);
    controller.abort();
    await expect(saving).rejects.toThrow(/abort/i);

    const broken = site({ 'a.html': '', 'b.html': '' });
    broken.files[1]!.blob = (() => {}) as unknown as Blob; // Can't be stored.
    await expect(repository.addUpload('B', broken)).rejects.toThrow();
    expect(await repository.list()).toEqual([]);
  });

  it('replaces all files, keeping the name and a start page that still exists', async () => {
    const { id, contentId } = await repository.addUpload(
      'Shop',
      site({ 'a.html': '', 'b.html': '', 'old.css': '' }),
    );
    await repository.setEntry(id, 'b.html');
    await repository.replaceFiles(id, site({ 'b.html': 'new', 'c.html': '' }));
    const replaced = (await read(id)) as UploadProject;
    expect(replaced).toMatchObject({ name: 'Shop', entryPath: 'b.html', fileCount: 2 });
    expect(replaced.contentId).not.toBe(contentId);
    expect(await pathsOf(id)).toEqual(['b.html', 'c.html']);

    await repository.replaceFiles(id, site({ 'home.html': '' }, 'home.html'));
    expect(await read(id)).toMatchObject({ entryPath: 'home.html' });
  });

  it('keeps the old files when replacing them fails', async () => {
    const { id } = await repository.addUpload('Shop', site({ 'a.html': '' }, 'a.html'));
    const broken = site({ 'b.html': '' });
    broken.files[0]!.blob = (() => {}) as unknown as Blob;
    await expect(repository.replaceFiles(id, broken)).rejects.toThrow();
    expect(await pathsOf(id)).toEqual(['a.html']);
    expect(await read(id)).toMatchObject({ entryPath: 'a.html' });
  });

  it('renames, and refuses changes to a project that is gone', async () => {
    const { id } = await repository.addUrl('Old', 'https://example.com/');
    await repository.rename(id, 'New');
    expect(await read(id)).toMatchObject({ name: 'New', url: 'https://example.com/' });
    await repository.remove(id);
    await expect(repository.rename(id, 'X')).rejects.toThrow(/no longer exists/);
    expect(await repository.list()).toEqual([]);
  });

  it('only accepts existing pages as the start page', async () => {
    const { id } = await repository.addUpload('Shop', site({ 'a.html': '' }));
    await expect(repository.setEntry(id, 'nope.html')).rejects.toThrow(/no longer part/);
  });
});
