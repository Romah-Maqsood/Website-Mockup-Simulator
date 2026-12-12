import { MAX_PATH_LENGTH } from '../../../shared/limits';

export type NormalizedPath =
  | { ok: true; path: string }
  /** "unsafe" paths try to leave the website's folder, or contain null bytes. */
  | { ok: false; reason: 'unsafe' | 'too-long' | 'empty' };

/**
 * Turns a path from a ZIP or folder into a clean relative path.
 * Paths that climb out of the website's folder ("zip slip") are refused.
 */
export function normalizePath(raw: string): NormalizedPath {
  if (raw.includes('\0')) return { ok: false, reason: 'unsafe' };

  const relative = raw.replace(/\\/g, '/').replace(/^\/*[a-z]:/i, '');
  const segments: string[] = [];
  for (const segment of relative.split('/')) {
    if (segment === '' || segment === '.') continue;
    if (segment === '..') {
      if (segments.length === 0) return { ok: false, reason: 'unsafe' };
      segments.pop();
    } else {
      segments.push(segment);
    }
  }

  const path = segments.join('/');
  if (path === '') return { ok: false, reason: 'empty' };
  if (path.length > MAX_PATH_LENGTH) return { ok: false, reason: 'too-long' };
  return { ok: true, path };
}

/** Files and folders that operating systems and Git add, never part of a website. */
const JUNK_NAMES = new Set(['__macosx', '.ds_store', 'thumbs.db', '.git']);

export function isJunkName(name: string): boolean {
  return JUNK_NAMES.has(name.toLowerCase());
}

export function isJunkPath(path: string): boolean {
  return path.split('/').some(isJunkName);
}
