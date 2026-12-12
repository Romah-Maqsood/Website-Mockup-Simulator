import type { Size } from '../devices/viewport';

/** Never shrink below this, so a tiny window still shows something. */
export const MIN_SCALE = 0.05;

interface ScaleInput {
  /** Space available for the device mockup. */
  available: Size;
  /** Full size of the device mockup (website viewport + frame). */
  content: Size;
  /** "fit" scales down to fit (never up); a number is a fixed zoom factor. */
  zoom: 'fit' | number;
}

/**
 * The visual scale of the mockup. The website itself always renders at its
 * real viewport size; this only shrinks or enlarges how it is displayed.
 */
export function computeScale({ available, content, zoom }: ScaleInput): number {
  if (zoom !== 'fit') return zoom;
  if (content.width <= 0 || content.height <= 0) return 1;
  if (available.width <= 0 || available.height <= 0) return MIN_SCALE;
  const fit = Math.min(available.width / content.width, available.height / content.height, 1);
  return Math.max(MIN_SCALE, fit);
}

/** e.g. 0.6432 → "64%" */
export function formatScale(scale: number): string {
  return `${Math.round(scale * 100)}%`;
}
