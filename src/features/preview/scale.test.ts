import { describe, expect, it } from 'vitest';
import { frameOuterSize, frameSpecFor } from './frameSpec';
import { MIN_SCALE, computeScale, formatScale } from './scale';

describe('computeScale', () => {
  const content = { width: 1000, height: 500 };

  it('shrinks to fit the limiting dimension', () => {
    expect(computeScale({ available: { width: 500, height: 1000 }, content, zoom: 'fit' })).toBe(
      0.5,
    );
    expect(computeScale({ available: { width: 2000, height: 250 }, content, zoom: 'fit' })).toBe(
      0.5,
    );
  });

  it('never enlarges in fit mode', () => {
    expect(computeScale({ available: { width: 4000, height: 4000 }, content, zoom: 'fit' })).toBe(
      1,
    );
  });

  it('uses a manual zoom as-is', () => {
    expect(computeScale({ available: { width: 10, height: 10 }, content, zoom: 1.5 })).toBe(1.5);
  });

  it('has a lower bound for tiny or unmeasured areas', () => {
    expect(computeScale({ available: { width: 0, height: 0 }, content, zoom: 'fit' })).toBe(
      MIN_SCALE,
    );
    expect(computeScale({ available: { width: 1, height: 1 }, content, zoom: 'fit' })).toBe(
      MIN_SCALE,
    );
  });

  it('formats as a percentage', () => {
    expect(formatScale(0.6432)).toBe('64%');
  });
});

describe('frame specs', () => {
  it('add the frame around the exact viewport', () => {
    const phone = frameSpecFor('mobile');
    expect(frameOuterSize({ width: 390, height: 844 }, phone)).toEqual({
      width: 390 + phone.insets.left + phone.insets.right,
      height: 844 + phone.insets.top + phone.insets.bottom,
    });
  });

  it('use a browser window for desktops and hardware frames otherwise', () => {
    expect(frameSpecFor('desktop').kind).toBe('browser');
    expect(frameSpecFor('tablet').kind).toBe('tablet');
    expect(frameSpecFor('mobile').kind).toBe('phone');
  });

  it('keep the screen corner radius inside the body', () => {
    for (const category of ['desktop', 'tablet', 'mobile'] as const) {
      const spec = frameSpecFor(category);
      expect(spec.screenRadius).toBeLessThanOrEqual(spec.outerRadius);
    }
  });
});
