import { MAX_UPLOAD_BYTES, formatBytes } from '../../../shared/limits';

/**
 * Works out what the user dropped or picked (an HTML file, loose files, a ZIP
 * or a folder) and rejects anything we cannot preview, with a message that
 * explains why. Nothing is read or extracted here: that happens in the
 * ingestion step.
 */

export type UploadKind = 'html' | 'files' | 'zip' | 'folder';

export interface IncomingUpload {
  kind: UploadKind;
  /** Suggested project name, from the file or folder name. */
  name: string;
  /** The selected files. Empty for a dragged folder (read later from `directoryEntry`). */
  files: File[];
  /** Present when a folder was dragged in; its files are read during ingestion. */
  directoryEntry?: FileSystemDirectoryEntry;
  /** Total size in bytes, or null when not known yet (dragged folders). */
  totalBytes: number | null;
}

export type DropResult = { ok: true; upload: IncomingUpload } | { ok: false; reason: string };

/** The parts of a DataTransfer we use, so tests can pass simple objects. */
export interface DropSource {
  readonly files: ArrayLike<File>;
  readonly items?: ArrayLike<DropItem>;
}

interface DropItem {
  readonly kind: string;
  webkitGetAsEntry?: () => FileSystemEntry | null;
}

export const SUPPORTED_DESCRIPTION = 'an HTML file, a ZIP, or a website folder';

const HTML_EXTENSIONS = ['.html', '.htm'];
const ZIP_EXTENSIONS = ['.zip'];

function extensionOf(fileName: string): string {
  const dot = fileName.lastIndexOf('.');
  return dot > 0 ? fileName.slice(dot).toLowerCase() : '';
}

function withoutExtension(fileName: string): string {
  const extension = extensionOf(fileName);
  return extension ? fileName.slice(0, -extension.length) : fileName;
}

const isHtml = (file: File) => HTML_EXTENSIONS.includes(extensionOf(file.name));
const isZip = (file: File) => ZIP_EXTENSIONS.includes(extensionOf(file.name));

/** The folder name for files chosen with the folder picker, if any. */
function pickedFolderName(files: File[]): string | null {
  // The folder picker gives every file a path such as "my-site/css/app.css".
  const path = files.find((file) => file.webkitRelativePath?.includes('/'))?.webkitRelativePath;
  return path ? (path.split('/')[0] ?? null) : null;
}

const fail = (reason: string): DropResult => ({ ok: false, reason });
const accept = (upload: IncomingUpload): DropResult => ({ ok: true, upload });

function overLimit(subject: string, bytes: number): DropResult {
  return fail(
    `${subject} ${formatBytes(bytes)}, which is over the ${formatBytes(MAX_UPLOAD_BYTES)} upload limit.`,
  );
}

/** Classifies files from a file picker (or a drop that contained no folders). */
export function classifyFiles(input: ArrayLike<File>): DropResult {
  const files = Array.from(input);
  if (files.length === 0) {
    return fail(`Nothing to preview. Add ${SUPPORTED_DESCRIPTION}.`);
  }

  const totalBytes = files.reduce((sum, file) => sum + file.size, 0);

  const folderName = pickedFolderName(files);
  if (folderName !== null) {
    if (totalBytes > MAX_UPLOAD_BYTES)
      return overLimit(`The folder “${folderName}” is`, totalBytes);
    if (!files.some(isHtml)) {
      return fail(
        `The folder “${folderName}” has no HTML page. A website needs at least one .html file.`,
      );
    }
    return accept({ kind: 'folder', name: folderName, files, totalBytes });
  }

  if (files.length === 1) {
    const file = files[0]!;
    if (isZip(file) || isHtml(file)) {
      if (totalBytes > MAX_UPLOAD_BYTES) return overLimit(`“${file.name}” is`, totalBytes);
      return accept({
        kind: isZip(file) ? 'zip' : 'html',
        name: withoutExtension(file.name),
        files,
        totalBytes,
      });
    }
    return fail(`“${file.name}” can’t be previewed. Add ${SUPPORTED_DESCRIPTION}.`);
  }

  if (files.some(isZip)) {
    return fail('Add one ZIP file at a time, on its own.');
  }

  const htmlFiles = files.filter(isHtml);
  if (htmlFiles.length === 0) {
    return fail(
      `None of the ${files.length} files is an HTML page. Include at least one .html file, or add a ZIP or folder.`,
    );
  }
  if (totalBytes > MAX_UPLOAD_BYTES)
    return overLimit(`These ${files.length} files are`, totalBytes);

  const entry = htmlFiles.find((file) => /^index\.html?$/i.test(file.name)) ?? htmlFiles[0]!;
  return accept({ kind: 'files', name: withoutExtension(entry.name), files, totalBytes });
}

/** Classifies a drag-and-drop, detecting dropped folders. */
export function classifyDataTransfer(source: DropSource): DropResult {
  const entries = Array.from(source.items ?? [])
    .filter((item) => item.kind === 'file')
    .map((item) => item.webkitGetAsEntry?.() ?? null);

  const folders = entries.filter(
    (entry): entry is FileSystemDirectoryEntry => entry !== null && entry.isDirectory,
  );

  if (folders.length > 1) return fail('Add one website folder at a time.');
  if (folders.length === 1) {
    if (entries.length > 1) return fail('Add the website folder on its own, without other files.');
    const folder = folders[0]!;
    return accept({
      kind: 'folder',
      name: folder.name,
      files: [],
      directoryEntry: folder,
      totalBytes: null,
    });
  }

  return classifyFiles(source.files);
}

/** A short human description, e.g. "ZIP archive · 14 MB". */
export function describeUpload(upload: IncomingUpload): string {
  const size = upload.totalBytes === null ? null : formatBytes(upload.totalBytes);
  const parts: Record<UploadKind, string> = {
    html: 'HTML file',
    zip: 'ZIP archive',
    folder: upload.files.length > 0 ? `Folder · ${upload.files.length} files` : 'Folder',
    files: `${upload.files.length} files`,
  };
  return size ? `${parts[upload.kind]} · ${size}` : parts[upload.kind];
}
