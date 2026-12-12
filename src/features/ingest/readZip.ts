import { inflateSync } from 'fflate';
import {
  MAX_COMPRESSION_RATIO,
  MAX_EXTRACTED_BYTES,
  MAX_PATH_LENGTH,
} from '../../../shared/limits';
import { mimeFor } from '../../../shared/mime';
import { crc32 } from './crc32';
import { LimitTracker } from './limitTracker';
import { isJunkPath, normalizePath } from '../../../shared/normalizePath';
import {
  IngestError,
  type IngestOptions,
  type IngestWarning,
  type ProjectFile,
  type ReadResult,
} from './types';
import {
  damagedZip,
  readEntryData,
  readZipDirectory,
  unsupportedZip,
  type ZipEntry,
} from './zipDirectory';

const STORED = 0;
const DEFLATE = 8;

interface PlannedFile {
  path: string;
  entry: ZipEntry;
}

/** Checks every entry against the rules before anything is extracted. */
async function planExtraction(
  file: Blob,
): Promise<{ planned: PlannedFile[]; warnings: IngestWarning[] }> {
  const limits = new LimitTracker(MAX_EXTRACTED_BYTES, 'Once extracted, this ZIP is');
  const planned: PlannedFile[] = [];
  const symlinks: string[] = [];
  const tooLong: string[] = [];
  const suspicious: string[] = [];

  for (const entry of await readZipDirectory(file)) {
    const normalized = normalizePath(entry.rawName);
    if (!normalized.ok) {
      if (normalized.reason === 'unsafe') {
        throw new IngestError(
          'This ZIP contains an unsafe file path that points outside its own folder, so nothing was opened.',
        );
      }
      if (normalized.reason === 'too-long') tooLong.push(entry.rawName);
      continue;
    }
    const { path } = normalized;
    if (entry.isDirectory || isJunkPath(path)) continue;
    if (entry.isSymlink) {
      symlinks.push(path);
      continue;
    }
    if (entry.isEncrypted) {
      throw new IngestError('This ZIP is password-protected. Create one without a password.');
    }
    if (entry.method !== STORED && entry.method !== DEFLATE) throw unsupportedZip();

    limits.add(path, entry.size);
    if (entry.size > entry.compressedSize * MAX_COMPRESSION_RATIO) suspicious.push(path);
    planned.push({ path, entry });
  }

  const warnings = [
    { message: 'Shortcuts (symbolic links) were skipped', paths: symlinks },
    {
      message: `Skipped because the path is longer than ${MAX_PATH_LENGTH} characters`,
      paths: tooLong,
    },
    { message: 'Unusually highly compressed', paths: suspicious },
  ].filter((warning) => warning.paths.length > 0);
  return { planned, warnings };
}

function decompress(entry: ZipEntry, data: Uint8Array<ArrayBuffer>): Uint8Array<ArrayBuffer> {
  let bytes = data;
  if (entry.method === DEFLATE) {
    try {
      // The output buffer is fixed at the declared size, which was checked
      // against the limits, so a ZIP that lies about sizes can't use more memory.
      bytes = inflateSync(data, { out: new Uint8Array(entry.size) });
    } catch {
      throw damagedZip();
    }
  }
  if (bytes.length !== entry.size || crc32(bytes) !== entry.crc32) throw damagedZip();
  return bytes;
}

/** Extracts a ZIP. Runs inside a Web Worker in the app (see zip.worker.ts). */
export async function readZip(
  file: Blob,
  { signal, onProgress }: IngestOptions = {},
): Promise<ReadResult> {
  onProgress?.({ step: 'reading', fraction: null });
  const { planned, warnings } = await planExtraction(file);

  const totalBytes = planned.reduce((sum, { entry }) => sum + entry.size, 0);
  const files: ProjectFile[] = [];
  let doneBytes = 0;
  let reportedPercent = -1;

  for (const { path, entry } of planned) {
    signal?.throwIfAborted();
    const bytes = decompress(entry, await readEntryData(file, entry));
    const mime = mimeFor(path);
    files.push({ path, blob: new Blob([bytes], { type: mime }), size: bytes.length, mime });

    doneBytes += entry.size;
    const percent = totalBytes === 0 ? 100 : Math.floor((doneBytes / totalBytes) * 100);
    if (percent !== reportedPercent) {
      reportedPercent = percent;
      onProgress?.({ step: 'extracting', fraction: percent / 100 });
    }
  }
  return { files, warnings };
}
