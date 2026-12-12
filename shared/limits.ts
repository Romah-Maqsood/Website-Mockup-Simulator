// Limits shared by the simulator app and the preview host.
// Keeping them in one place means validation messages and checks never drift.

const MB = 1024 * 1024;

/** Maximum size of a single upload (HTML file, ZIP, or folder). */
export const MAX_UPLOAD_BYTES = 250 * MB;

/** Maximum total size after a ZIP is extracted (zip-bomb protection). */
export const MAX_EXTRACTED_BYTES = 500 * MB;

/** Maximum number of files in one project. */
export const MAX_FILE_COUNT = 5000;

/** A single ZIP entry expanding more than this ratio is treated as suspicious. */
export const MAX_COMPRESSION_RATIO = 100;

/** Maximum length of a file path inside a project. */
export const MAX_PATH_LENGTH = 512;

/** Maximum size of one file in a client link: the most Cloudflare accepts in one request. */
export const MAX_SHARED_FILE_BYTES = 100 * 1000 * 1000;

/** Allowed range for custom viewport dimensions, in CSS pixels. */
export const VIEWPORT_LIMITS = {
  minWidth: 200,
  maxWidth: 7680,
  minHeight: 200,
  maxHeight: 4320,
} as const;

/** Formats a byte count for user-facing messages, e.g. "250 MB". */
export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  const units = ['KB', 'MB', 'GB'];
  let value = bytes / 1024;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }
  const rounded = value >= 10 ? Math.round(value) : Math.round(value * 10) / 10;
  return `${rounded} ${units[unit]}`;
}
