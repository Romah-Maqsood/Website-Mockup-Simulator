import { describe, expect, it } from 'vitest';
import { MAX_UPLOAD_BYTES, VIEWPORT_LIMITS, formatBytes } from './limits.ts';

describe('limits', () => {
  it('allows uploads up to 250 MB', () => {
    expect(MAX_UPLOAD_BYTES).toBe(250 * 1024 * 1024);
    expect(formatBytes(MAX_UPLOAD_BYTES)).toBe('250 MB');
  });

  it('has a sensible viewport range', () => {
    expect(VIEWPORT_LIMITS.minWidth).toBeLessThan(VIEWPORT_LIMITS.maxWidth);
    expect(VIEWPORT_LIMITS.minHeight).toBeLessThan(VIEWPORT_LIMITS.maxHeight);
  });
});

describe('formatBytes', () => {
  it.each([
    [0, '0 B'],
    [512, '512 B'],
    [1536, '1.5 KB'],
    [14.2 * 1024 * 1024, '14 MB'],
    [3 * 1024 * 1024 * 1024, '3 GB'],
    [-1, '0 B'],
    [Number.NaN, '0 B'],
  ])('formats %d as %s', (input, expected) => {
    expect(formatBytes(input)).toBe(expected);
  });
});
