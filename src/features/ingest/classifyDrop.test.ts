import { describe, expect, it } from 'vitest';
import { MAX_UPLOAD_BYTES } from '../../../shared/limits';
import {
  classifyDataTransfer,
  classifyFiles,
  describeUpload,
  type DropResult,
  type DropSource,
} from './classifyDrop';

function makeFile(name: string, options: { size?: number; relativePath?: string } = {}): File {
  const file = new File(['x'], name);
  if (options.size !== undefined) Object.defineProperty(file, 'size', { value: options.size });
  Object.defineProperty(file, 'webkitRelativePath', { value: options.relativePath ?? '' });
  return file;
}

function expectOk(result: DropResult) {
  if (!result.ok) throw new Error(`Expected success, got: ${result.reason}`);
  return result.upload;
}

function expectFail(result: DropResult) {
  if (result.ok) throw new Error('Expected a failure');
  return result.reason;
}

describe('classifyFiles', () => {
  it('accepts a single HTML file and names the project after it', () => {
    const upload = expectOk(classifyFiles([makeFile('Landing Page.html')]));
    expect(upload.kind).toBe('html');
    expect(upload.name).toBe('Landing Page');
  });

  it('accepts .htm and upper-case extensions', () => {
    expect(expectOk(classifyFiles([makeFile('INDEX.HTM')])).kind).toBe('html');
  });

  it('accepts a single ZIP file', () => {
    const upload = expectOk(classifyFiles([makeFile('client-site.zip')]));
    expect(upload.kind).toBe('zip');
    expect(upload.name).toBe('client-site');
  });

  it('accepts loose files that include an HTML page, preferring index.html for the name', () => {
    const upload = expectOk(
      classifyFiles([makeFile('about.html'), makeFile('index.html'), makeFile('style.css')]),
    );
    expect(upload.kind).toBe('files');
    expect(upload.name).toBe('index');
    expect(upload.files).toHaveLength(3);
  });

  it('recognises a folder chosen with the folder picker', () => {
    const upload = expectOk(
      classifyFiles([
        makeFile('index.html', { relativePath: 'my-site/index.html' }),
        makeFile('app.css', { relativePath: 'my-site/css/app.css' }),
      ]),
    );
    expect(upload.kind).toBe('folder');
    expect(upload.name).toBe('my-site');
  });

  it('rejects a picked folder without any HTML page', () => {
    const reason = expectFail(
      classifyFiles([makeFile('app.css', { relativePath: 'assets/app.css' })]),
    );
    expect(reason).toMatch(/no HTML page/);
  });

  it('rejects an empty selection', () => {
    expect(expectFail(classifyFiles([]))).toMatch(/Nothing to preview/);
  });

  it('rejects unsupported single files with their name in the message', () => {
    expect(expectFail(classifyFiles([makeFile('photo.png')]))).toMatch(/“photo.png” can’t be/);
  });

  it('rejects files without an extension', () => {
    expect(expectFail(classifyFiles([makeFile('README')]))).toMatch(/can’t be previewed/);
  });

  it('rejects several files when none is HTML', () => {
    expect(expectFail(classifyFiles([makeFile('a.css'), makeFile('b.js')]))).toMatch(
      /None of the 2 files/,
    );
  });

  it('rejects a ZIP mixed with other files', () => {
    expect(expectFail(classifyFiles([makeFile('site.zip'), makeFile('index.html')]))).toMatch(
      /one ZIP file at a time/,
    );
  });

  it('rejects uploads over the size limit', () => {
    const reason = expectFail(
      classifyFiles([makeFile('huge.zip', { size: MAX_UPLOAD_BYTES + 1 })]),
    );
    expect(reason).toMatch(/over the 250 MB upload limit/);
  });

  it('accepts uploads exactly at the size limit', () => {
    expectOk(classifyFiles([makeFile('big.zip', { size: MAX_UPLOAD_BYTES })]));
  });
});

describe('classifyDataTransfer', () => {
  const directory = (name: string) =>
    ({ name, isDirectory: true, isFile: false }) as unknown as FileSystemEntry;
  const fileEntry = (name: string) =>
    ({ name, isDirectory: false, isFile: true }) as unknown as FileSystemEntry;

  function source(entries: FileSystemEntry[], files: File[] = []): DropSource {
    return {
      files,
      items: entries.map((entry) => ({ kind: 'file', webkitGetAsEntry: () => entry })),
    };
  }

  it('recognises a dragged folder', () => {
    const upload = expectOk(classifyDataTransfer(source([directory('portfolio')])));
    expect(upload.kind).toBe('folder');
    expect(upload.name).toBe('portfolio');
    expect(upload.directoryEntry).toBeDefined();
    expect(upload.totalBytes).toBeNull();
  });

  it('rejects more than one dragged folder', () => {
    expect(expectFail(classifyDataTransfer(source([directory('a'), directory('b')])))).toMatch(
      /one website folder/,
    );
  });

  it('rejects a folder dragged together with files', () => {
    expect(expectFail(classifyDataTransfer(source([directory('a'), fileEntry('x.html')])))).toMatch(
      /on its own/,
    );
  });

  it('falls back to file classification when no folders are dropped', () => {
    const file = makeFile('index.html');
    expect(expectOk(classifyDataTransfer(source([fileEntry('index.html')], [file]))).kind).toBe(
      'html',
    );
  });

  it('works when the browser exposes no items list', () => {
    expect(expectOk(classifyDataTransfer({ files: [makeFile('site.zip')] })).kind).toBe('zip');
  });
});

describe('describeUpload', () => {
  it('describes each kind of upload', () => {
    expect(describeUpload(expectOk(classifyFiles([makeFile('a.zip', { size: 2048 })])))).toBe(
      'ZIP archive · 2 KB',
    );
    expect(describeUpload({ kind: 'folder', name: 'x', files: [], totalBytes: null })).toBe(
      'Folder',
    );
  });
});
