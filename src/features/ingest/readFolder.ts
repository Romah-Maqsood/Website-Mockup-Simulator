import { MAX_PATH_LENGTH, MAX_UPLOAD_BYTES } from '../../../shared/limits';
import { mimeFor } from '../../../shared/mime';
import { LimitTracker } from './limitTracker';
import { isJunkName, isJunkPath, normalizePath } from '../../../shared/normalizePath';
import { IngestError, type IngestOptions, type ProjectFile, type ReadResult } from './types';

/** Applies the shared path rules and limits to files as they are found. */
class FileCollector {
  private readonly files: ProjectFile[] = [];
  private readonly tooLong: string[] = [];
  private readonly limits: LimitTracker;

  constructor(tooLarge: string) {
    this.limits = new LimitTracker(MAX_UPLOAD_BYTES, tooLarge);
  }

  add(rawPath: string, file: File) {
    const normalized = normalizePath(rawPath);
    if (!normalized.ok) {
      if (normalized.reason === 'unsafe') {
        throw new IngestError('One of the files has an unsafe path, so nothing was opened.');
      }
      if (normalized.reason === 'too-long') this.tooLong.push(rawPath);
      return;
    }
    const { path } = normalized;
    if (isJunkPath(path)) return;
    this.limits.add(path, file.size);
    this.files.push({ path, blob: file, size: file.size, mime: mimeFor(path) });
  }

  result(): ReadResult {
    const warnings = [
      {
        message: `Skipped because the path is longer than ${MAX_PATH_LENGTH} characters`,
        paths: this.tooLong,
      },
    ].filter((warning) => warning.paths.length > 0);
    return { files: this.files, warnings };
  }
}

/** Files from a picker or a drop: a single page, loose files, or a whole picked folder. */
export function readFileList(files: readonly File[]): ReadResult {
  const collector = new FileCollector('Together, the files are');
  for (const file of files) collector.add(file.webkitRelativePath || file.name, file);
  return collector.result();
}

const readBatch = (reader: FileSystemDirectoryReader) =>
  new Promise<FileSystemEntry[]>((resolve, reject) => reader.readEntries(resolve, reject));

const openFile = (entry: FileSystemFileEntry) =>
  new Promise<File>((resolve, reject) => entry.file(resolve, reject));

/** A dragged folder, including everything inside it. */
export async function readDirectory(
  root: FileSystemDirectoryEntry,
  { signal, onProgress }: IngestOptions = {},
): Promise<ReadResult> {
  onProgress?.({ step: 'reading', fraction: null });
  const collector = new FileCollector('The folder is');
  const pending = [{ directory: root, prefix: '' }];

  for (let next = pending.pop(); next; next = pending.pop()) {
    const { directory, prefix } = next;
    const reader = directory.createReader();
    // Each call returns only the next batch (100 in Chrome); an empty one means done.
    for (;;) {
      const batch = await readBatch(reader);
      signal?.throwIfAborted();
      if (batch.length === 0) break;

      const entries = batch.filter((entry) => !isJunkName(entry.name));
      const opened = await Promise.all(
        entries
          .filter((entry): entry is FileSystemFileEntry => entry.isFile)
          .map(async (entry) => ({ path: prefix + entry.name, file: await openFile(entry) })),
      );
      for (const { path, file } of opened) collector.add(path, file);
      for (const entry of entries) {
        if (entry.isDirectory) {
          pending.push({
            directory: entry as FileSystemDirectoryEntry,
            prefix: `${prefix}${entry.name}/`,
          });
        }
      }
    }
  }
  return collector.result();
}
