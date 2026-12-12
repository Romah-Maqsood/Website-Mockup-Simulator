// @vitest-environment node
import { strToU8, zipSync, type Zippable } from 'fflate';
import { describe, expect, it } from 'vitest';
import { MAX_EXTRACTED_BYTES, MAX_FILE_COUNT, MAX_PATH_LENGTH } from '../../../shared/limits';
import { readZip } from './readZip';

const ENTRY_SIGNATURE = 0x02014b50;
const page = strToU8('<h1>Hello</h1>');

/** Builds a ZIP, optionally changing bytes of its first directory entry. */
function makeZip(contents: Zippable, patch?: (view: DataView, entryAt: number) => void): Blob {
  const bytes = zipSync(contents);
  if (patch) {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    let at = 0;
    while (view.getUint32(at, true) !== ENTRY_SIGNATURE) at += 1;
    patch(view, at);
  }
  return new Blob([bytes]);
}

const pathsOf = async (zip: Blob) => (await readZip(zip)).files.map((file) => file.path);

describe('readZip', () => {
  it('extracts deflated and stored files with their content and type', async () => {
    const css = strToU8('body { color: red }'.repeat(20));
    const { files, warnings } = await readZip(
      makeZip({ 'site/index.html': [page, { level: 0 }], 'site/css/app.css': css }),
    );
    expect(files.map(({ path, size, mime }) => ({ path, size, mime }))).toEqual([
      { path: 'site/index.html', size: page.length, mime: 'text/html' },
      { path: 'site/css/app.css', size: css.length, mime: 'text/css' },
    ]);
    expect(await files[0]!.blob.text()).toBe('<h1>Hello</h1>');
    expect(await files[1]!.blob.text()).toBe('body { color: red }'.repeat(20));
    expect(warnings).toEqual([]);
  });

  it('skips folders and junk, and keeps empty files and non-English names', async () => {
    const zip = makeZip({
      'css/': new Uint8Array(),
      '__MACOSX/._index.html': page,
      '.DS_Store': page,
      'página-日本.html': page,
      'empty.css': new Uint8Array(),
    });
    expect(await pathsOf(zip)).toEqual(['página-日本.html', 'empty.css']);
  });

  it('finds the directory when the ZIP has a comment', async () => {
    const bytes = zipSync({ 'index.html': page });
    const comment = strToU8('Made by a tool');
    new DataView(bytes.buffer).setUint16(bytes.length - 2, comment.length, true);
    expect(await pathsOf(new Blob([bytes, comment]))).toEqual(['index.html']);
  });

  it('reports progress up to 100%', async () => {
    const fractions: Array<number | null> = [];
    await readZip(makeZip({ 'a.html': page, 'b.html': page }), {
      onProgress: ({ fraction }) => fractions.push(fraction),
    });
    expect(fractions).toEqual([null, 0.5, 1]);
  });

  it('refuses a file that isn’t a ZIP', async () => {
    await expect(readZip(new Blob(['just some text, long enough']))).rejects.toThrow(
      /isn’t a real ZIP/,
    );
    await expect(readZip(new Blob([]))).rejects.toThrow(/isn’t a real ZIP/);
  });

  it('refuses a ZIP that was cut off', async () => {
    const zip = makeZip({ 'index.html': page });
    await expect(readZip(zip.slice(0, zip.size - 30))).rejects.toThrow(/damaged/);
  });

  it('refuses a ZIP whose content doesn’t match its checksum', async () => {
    const zip = makeZip({ 'index.html': page }, (view, at) => view.setUint32(at + 16, 1, true));
    await expect(readZip(zip)).rejects.toThrow(/damaged/);
  });

  it.each([1, 5000])('refuses a file that lies about its size (%d bytes)', async (size) => {
    const zip = makeZip({ 'index.html': strToU8('abc'.repeat(500)) }, (view, at) =>
      view.setUint32(at + 24, size, true),
    );
    await expect(readZip(zip)).rejects.toThrow(/damaged/);
  });

  it('refuses a password-protected ZIP', async () => {
    const zip = makeZip({ 'index.html': page }, (view, at) => view.setUint16(at + 8, 1, true));
    await expect(readZip(zip)).rejects.toThrow(/password-protected/);
  });

  it('refuses unsupported compression and ZIP64', async () => {
    const lzma = makeZip({ 'index.html': page }, (view, at) => view.setUint16(at + 10, 14, true));
    await expect(readZip(lzma)).rejects.toThrow(/isn’t supported/);
    const zip64 = makeZip({ 'index.html': page }, (view, at) =>
      view.setUint32(at + 24, 0xffffffff, true),
    );
    await expect(readZip(zip64)).rejects.toThrow(/isn’t supported/);
  });

  it.each(['../evil.html', 'a/../../evil.html', '..\\evil.html'])(
    'refuses the whole ZIP when it contains %j',
    async (name) => {
      await expect(readZip(makeZip({ 'index.html': page, [name]: page }))).rejects.toThrow(
        /unsafe file path/,
      );
    },
  );

  it('skips symbolic links and over-long paths, with a warning', async () => {
    const longName = `${'a'.repeat(MAX_PATH_LENGTH)}.css`;
    const { files, warnings } = await readZip(
      makeZip({
        'index.html': page,
        'link.html': [strToU8('/etc/passwd'), { os: 3, attrs: (0o120777 << 16) >>> 0 }],
        [longName]: page,
      }),
    );
    expect(files.map((file) => file.path)).toEqual(['index.html']);
    expect(warnings.map((warning) => warning.paths)).toEqual([['link.html'], [longName]]);
  });

  it('keeps highly compressed files, with a warning', async () => {
    const { files, warnings } = await readZip(makeZip({ 'big.txt': new Uint8Array(1_000_000) }));
    expect(files).toHaveLength(1);
    expect(warnings[0]!.paths).toEqual(['big.txt']);
  });

  it('refuses a ZIP that would be too large, before extracting it', async () => {
    const zip = makeZip({ 'index.html': page }, (view, at) =>
      view.setUint32(at + 24, MAX_EXTRACTED_BYTES + 1, true),
    );
    await expect(readZip(zip)).rejects.toThrow(/over the 500 MB limit/);
  });

  it('refuses too many files and explains node_modules', async () => {
    const contents: Zippable = {};
    for (let index = 0; index <= MAX_FILE_COUNT; index += 1) {
      contents[`node_modules/${index}.js`] = [new Uint8Array(), { level: 0 }];
    }
    await expect(readZip(makeZip(contents))).rejects.toThrow(/more than 5,000 files.*node_modules/);
  });

  it('stops when cancelled', async () => {
    const zip = makeZip({ 'index.html': page });
    await expect(readZip(zip, { signal: AbortSignal.abort() })).rejects.toThrow(/abort/i);
  });
});
