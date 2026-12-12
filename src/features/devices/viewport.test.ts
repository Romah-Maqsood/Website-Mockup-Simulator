import { describe, expect, it } from 'vitest';
import { findPreset } from './presets';
import {
  applyPreset,
  clampDimension,
  defaultViewport,
  isViewportAtDefault,
  orientationOf,
  resetViewport,
  resizeViewport,
  rotateViewport,
  sanitizeViewport,
} from './viewport';

const preset = (id: string) => {
  const found = findPreset(id);
  if (!found) throw new Error(`No preset ${id}`);
  return found;
};

describe('orientation and rotation', () => {
  it('derives orientation from the size (square counts as portrait)', () => {
    expect(orientationOf({ width: 390, height: 844 })).toBe('portrait');
    expect(orientationOf({ width: 844, height: 390 })).toBe('landscape');
    expect(orientationOf({ width: 500, height: 500 })).toBe('portrait');
  });

  it('rotating swaps width and height and keeps the preset', () => {
    const rotated = rotateViewport(defaultViewport('mobile'));
    expect(rotated).toEqual({ presetId: 'mobile-390', width: 844, height: 390 });
    expect(rotateViewport(rotated)).toEqual(defaultViewport('mobile'));
  });
});

describe('applyPreset', () => {
  it('keeps landscape orientation when switching phone presets', () => {
    const landscape = rotateViewport(defaultViewport('mobile'));
    expect(applyPreset(landscape, preset('mobile-412'))).toEqual({
      presetId: 'mobile-412',
      width: 915,
      height: 412,
    });
  });

  it('always uses the native size for desktops', () => {
    expect(applyPreset(defaultViewport('desktop'), preset('desktop-1920'))).toEqual({
      presetId: 'desktop-1920',
      width: 1920,
      height: 1080,
    });
  });
});

describe('clampDimension', () => {
  it('rounds and accepts values in range', () => {
    expect(clampDimension(390.6, 'width')).toMatchObject({ value: 391, adjusted: false });
  });

  it('limits values outside the range and reports it', () => {
    expect(clampDimension(50, 'width')).toMatchObject({ value: 200, adjusted: true });
    expect(clampDimension(99999, 'height')).toMatchObject({ value: 4320, adjusted: true });
  });

  it('rejects non-numbers', () => {
    expect(clampDimension(Number.NaN, 'width')).toBeNull();
    expect(clampDimension(Number.POSITIVE_INFINITY, 'width')).toBeNull();
  });
});

describe('resizeViewport', () => {
  it('becomes a custom size when no preset matches', () => {
    expect(resizeViewport(defaultViewport('mobile'), 'mobile', { width: 400 })).toEqual({
      presetId: null,
      width: 400,
      height: 844,
    });
  });

  it('recognises a preset size, in either orientation for phones', () => {
    expect(
      resizeViewport({ presetId: null, width: 1, height: 1 }, 'mobile', {
        width: 852,
        height: 393,
      }).presetId,
    ).toBe('mobile-393');
  });

  it('does not match rotated desktop sizes', () => {
    expect(
      resizeViewport(defaultViewport('desktop'), 'desktop', { width: 900, height: 1440 }).presetId,
    ).toBeNull();
  });
});

describe('reset', () => {
  it('returns a rotated preset to its native orientation', () => {
    const rotated = rotateViewport(defaultViewport('tablet'));
    expect(isViewportAtDefault(rotated, 'tablet')).toBe(false);
    expect(resetViewport(rotated, 'tablet')).toEqual(defaultViewport('tablet'));
  });

  it('returns a custom size to the category default', () => {
    const custom = { presetId: null, width: 1000, height: 700 };
    expect(resetViewport(custom, 'desktop')).toEqual(defaultViewport('desktop'));
  });

  it('knows when nothing needs resetting', () => {
    expect(isViewportAtDefault(defaultViewport('desktop'), 'desktop')).toBe(true);
  });
});

describe('sanitizeViewport', () => {
  it('repairs invalid saved data', () => {
    expect(sanitizeViewport(null, 'mobile')).toEqual(defaultViewport('mobile'));
    expect(sanitizeViewport({ width: 'abc', height: 10 }, 'mobile')).toEqual(
      defaultViewport('mobile'),
    );
  });

  it('clamps and re-matches saved sizes', () => {
    expect(sanitizeViewport({ presetId: 'gone', width: 390, height: 844 }, 'mobile')).toEqual({
      presetId: 'mobile-390',
      width: 390,
      height: 844,
    });
    expect(sanitizeViewport({ width: 10, height: 10 }, 'mobile')).toEqual({
      presetId: null,
      width: 200,
      height: 200,
    });
  });
});
