import type { DeviceCategory } from '../devices/presets';
import type { Size } from '../devices/viewport';

/**
 * Dimensions of the drawn device frame around the website viewport, in CSS
 * pixels at 100% scale. The frame adds space; it never reduces the viewport.
 */

export type FrameKind = 'browser' | 'tablet' | 'phone';

export interface Insets {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export interface FrameSpec {
  kind: FrameKind;
  insets: Insets;
  /** Corner radius of the outer body. */
  outerRadius: number;
  /** Corner radius of the screen (clips the website, like a real device). */
  screenRadius: number;
}

const even = (value: number): Insets => ({ top: value, right: value, bottom: value, left: value });

const BROWSER: FrameSpec = {
  kind: 'browser',
  // 44px browser bar on top, 1px border elsewhere.
  insets: { top: 44, right: 1, bottom: 1, left: 1 },
  outerRadius: 12,
  screenRadius: 0,
};

const TABLET: FrameSpec = {
  kind: 'tablet',
  insets: even(22),
  outerRadius: 38,
  screenRadius: 16,
};

const PHONE: FrameSpec = {
  kind: 'phone',
  insets: even(13),
  outerRadius: 54,
  screenRadius: 42,
};

export function frameSpecFor(category: DeviceCategory): FrameSpec {
  switch (category) {
    case 'desktop':
      return BROWSER;
    case 'tablet':
      return TABLET;
    case 'mobile':
      return PHONE;
  }
}

/** Total size of the mockup: viewport plus frame. */
export function frameOuterSize(viewport: Size, spec: FrameSpec): Size {
  return {
    width: viewport.width + spec.insets.left + spec.insets.right,
    height: viewport.height + spec.insets.top + spec.insets.bottom,
  };
}
