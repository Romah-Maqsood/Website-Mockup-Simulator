import { IngestError } from './types';

/**
 * Reads a ZIP's central directory (its table of contents) without extracting
 * anything, so every entry can be checked first.
 */

export interface ZipEntry {
  /** The name exactly as stored; not safe to use until normalised. */
  rawName: string;
  isDirectory: boolean;
  isSymlink: boolean;
  isEncrypted: boolean;
  /** 0 = stored, 8 = deflate. */
  method: number;
  crc32: number;
  compressedSize: number;
  /** Declared size once extracted. */
  size: number;
  /** Where the entry's local header starts in the ZIP. */
  headerOffset: number;
}

const END_SIGNATURE = 0x06054b50;
const ENTRY_SIGNATURE = 0x02014b50;
const LOCAL_SIGNATURE = 0x04034b50;
const END_SIZE = 22;
const ENTRY_SIZE = 46;
const LOCAL_SIZE = 30;
const MAX_COMMENT = 0xffff;
const UNIX_TYPE_MASK = 0xf000;
const UNIX_SYMLINK = 0xa000;

export const damagedZip = () =>
  new IngestError('The ZIP file is damaged or incomplete. Try creating it again.');

export const unsupportedZip = () =>
  new IngestError(
    'This ZIP uses a format that isn’t supported. Create it again with your computer’s built-in “Compress” option.',
  );

async function readBytes(file: Blob, start: number, end: number): Promise<Uint8Array<ArrayBuffer>> {
  if (end < start || end > file.size) throw damagedZip();
  return new Uint8Array(await file.slice(start, end).arrayBuffer());
}

const viewOf = (bytes: Uint8Array) =>
  new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);

/** Names should be UTF-8, but some older tools use a local encoding instead. */
function decodeName(bytes: Uint8Array): string {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder('windows-1252').decode(bytes);
  }
}

async function findDirectory(file: Blob): Promise<{ start: number; end: number; count: number }> {
  // The end record sits at the very end, followed only by an optional comment.
  const tail = await readBytes(file, Math.max(0, file.size - END_SIZE - MAX_COMMENT), file.size);
  const view = viewOf(tail);

  for (let at = tail.length - END_SIZE; at >= 0; at -= 1) {
    if (view.getUint32(at, true) !== END_SIGNATURE) continue;
    const count = view.getUint16(at + 10, true);
    const size = view.getUint32(at + 12, true);
    const start = view.getUint32(at + 16, true);
    // These markers mean the real values are in a ZIP64 record.
    if (count === 0xffff || size === 0xffffffff || start === 0xffffffff) throw unsupportedZip();
    return { start, end: start + size, count };
  }

  const head = await readBytes(file, 0, Math.min(4, file.size));
  if (head.length === 4 && viewOf(head).getUint32(0, true) === LOCAL_SIGNATURE) throw damagedZip();
  throw new IngestError('This isn’t a real ZIP file, even though its name ends in “.zip”.');
}

/** Yields entries one at a time, so a caller can stop early when a limit is crossed. */
export async function readZipDirectory(file: Blob): Promise<Iterable<ZipEntry>> {
  const { start, end, count } = await findDirectory(file);
  return parseEntries(await readBytes(file, start, end), count);
}

function* parseEntries(bytes: Uint8Array, count: number): Generator<ZipEntry> {
  const view = viewOf(bytes);
  let at = 0;
  for (let index = 0; index < count; index += 1) {
    if (at + ENTRY_SIZE > bytes.length || view.getUint32(at, true) !== ENTRY_SIGNATURE) {
      throw damagedZip();
    }
    const nameLength = view.getUint16(at + 28, true);
    const extraLength = view.getUint16(at + 30, true);
    const commentLength = view.getUint16(at + 32, true);
    const nameStart = at + ENTRY_SIZE;
    const next = nameStart + nameLength + extraLength + commentLength;
    if (next > bytes.length) throw damagedZip();

    const rawName = decodeName(bytes.subarray(nameStart, nameStart + nameLength));
    const compressedSize = view.getUint32(at + 20, true);
    const size = view.getUint32(at + 24, true);
    const headerOffset = view.getUint32(at + 42, true);
    if ([compressedSize, size, headerOffset].includes(0xffffffff)) throw unsupportedZip();

    yield {
      rawName,
      isDirectory: /[\\/]$/.test(rawName),
      isSymlink: ((view.getUint32(at + 38, true) >>> 16) & UNIX_TYPE_MASK) === UNIX_SYMLINK,
      isEncrypted: (view.getUint16(at + 8, true) & 1) === 1,
      method: view.getUint16(at + 10, true),
      crc32: view.getUint32(at + 16, true),
      compressedSize,
      size,
      headerOffset,
    };
    at = next;
  }
}

/** Reads one entry's compressed data. */
export async function readEntryData(file: Blob, entry: ZipEntry): Promise<Uint8Array<ArrayBuffer>> {
  const dataOffset = entry.headerOffset + LOCAL_SIZE;
  const view = viewOf(await readBytes(file, entry.headerOffset, dataOffset));
  if (view.getUint32(0, true) !== LOCAL_SIGNATURE) throw damagedZip();
  const start = dataOffset + view.getUint16(26, true) + view.getUint16(28, true);
  return readBytes(file, start, start + entry.compressedSize);
}
