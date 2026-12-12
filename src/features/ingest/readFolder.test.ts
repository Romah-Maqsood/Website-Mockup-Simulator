import { describe, expect, it, vi } from 'vitest';
import { MAX_UPLOAD_BYTES } from '../../../shared/limits';
import { readDirectory, readFileList } from './readFolder';

function makeFile(name: string, options: { size?: number; relativePath?: string } = {}): File {
  const file = new File(['x'], name);
  if (options.size !== undefined) Object.defineProperty(file, 'size', { value: options.size });
  Object.defineProperty(file, 'webkitRelativePath', { value: options.relativePath ?? '' });
  return file;
}

const fileEntry = (file: File) =>
  ({
    name: file.name,
    isFile: true,
    isDirectory: false,
    file: (resolve: (file: File) => void) => resolve(file),
  }) as unknown as FileSystemEntry;

/** Like Chrome, hands out at most 100 entries per call. */
function directory(name: string, children: FileSystemEntry[]) {
  const createReader = vi.fn(() => {
    let at = 0;
    return {
      readEntries: (resolve: (entries: FileSystemEntry[]) => void) => {
        resolve(children.slice(at, at + 100));
        at += 100;
      },
    };
  });
  return {
    name,
    isFile: false,
    isDirectory: true,
    createReader,
  } as unknown as FileSystemDirectoryEntry;
}

describe('readFileList', () => {
  it('uses folder paths when there are any, and ignores junk', () => {
    const { files } = readFileList([
      makeFile('index.html', { relativePath: 'site/index.html' }),
      makeFile('app.css', { relativePath: 'site/css/app.css' }),
      makeFile('pack', { relativePath: 'site/.git/pack', size: MAX_UPLOAD_BYTES + 1 }),
    ]);
    expect(files.map((file) => file.path)).toEqual(['site/index.html', 'site/css/app.css']);
    expect(files[1]!.mime).toBe('text/css');
  });

  it('refuses files that are too large together', () => {
    const half = MAX_UPLOAD_BYTES / 2 + 1;
    expect(() =>
      readFileList([makeFile('a.html', { size: half }), makeFile('b.mp4', { size: half })]),
    ).toThrow(/over the 250 MB limit/);
  });
});

describe('readDirectory', () => {
  it('reads every batch and every nested folder', async () => {
    const images = Array.from({ length: 250 }, (_, index) => fileEntry(makeFile(`${index}.png`)));
    const { files } = await readDirectory(
      directory('site', [
        fileEntry(makeFile('index.html')),
        directory('img', [directory('large', images)]),
      ]),
    );
    expect(files).toHaveLength(251);
    expect(files.map((file) => file.path)).toContain('img/large/249.png');
  });

  it('doesn’t open junk folders', async () => {
    const git = directory('.git', [fileEntry(makeFile('HEAD'))]);
    const { files } = await readDirectory(
      directory('site', [git, fileEntry(makeFile('index.html'))]),
    );
    expect(files.map((file) => file.path)).toEqual(['index.html']);
    expect(git.createReader).not.toHaveBeenCalled();
  });

  it('refuses a folder over the limit', async () => {
    const huge = fileEntry(makeFile('video.mp4', { size: MAX_UPLOAD_BYTES + 1 }));
    await expect(readDirectory(directory('site', [huge]))).rejects.toThrow(/The folder is over/);
  });

  it('stops when cancelled', async () => {
    await expect(
      readDirectory(directory('site', []), { signal: AbortSignal.abort() }),
    ).rejects.toThrow(/abort/i);
  });
});
