import { VIEWPORT_LIMITS } from '../../../shared/limits';
import {
  PRESETS,
  defaultPreset,
  findPreset,
  type DeviceCategory,
  type DevicePreset,
} from './presets';

/**
 * The viewport is the exact size, in CSS pixels, at which the website renders.
 * Rotation simply swaps width and height, so orientation is derived from them.
 * All functions here are pure: they return a new viewport and never mutate.
 */

export type Orientation = 'portrait' | 'landscape';

export interface Viewport {
  /** The preset in use, or null for a custom size. */
  presetId: string | null;
  width: number;
  height: number;
}

export interface Size {
  width: number;
  height: number;
}

/** Desktops are not rotated; tablets and phones are. */
export function isRotatable(category: DeviceCategory): boolean {
  return category !== 'desktop';
}

export function orientationOf(size: Size): Orientation {
  return size.width > size.height ? 'landscape' : 'portrait';
}

export function viewportFromPreset(preset: DevicePreset, orientation?: Orientation): Viewport {
  const swap = orientation !== undefined && orientation !== orientationOf(preset);
  return {
    presetId: preset.id,
    width: swap ? preset.height : preset.width,
    height: swap ? preset.width : preset.height,
  };
}

export function defaultViewport(category: DeviceCategory): Viewport {
  return viewportFromPreset(defaultPreset(category));
}

/** Switches preset, keeping the current orientation for rotatable devices. */
export function applyPreset(current: Viewport, preset: DevicePreset): Viewport {
  return isRotatable(preset.category)
    ? viewportFromPreset(preset, orientationOf(current))
    : viewportFromPreset(preset);
}

export function rotateViewport(current: Viewport): Viewport {
  return { ...current, width: current.height, height: current.width };
}

export interface ClampResult {
  value: number;
  /** True when the value had to be changed to fit the allowed range. */
  adjusted: boolean;
  min: number;
  max: number;
}

/** Rounds and limits a typed dimension. Returns null for non-numbers. */
export function clampDimension(value: number, axis: 'width' | 'height'): ClampResult | null {
  if (!Number.isFinite(value)) return null;
  const min = axis === 'width' ? VIEWPORT_LIMITS.minWidth : VIEWPORT_LIMITS.minHeight;
  const max = axis === 'width' ? VIEWPORT_LIMITS.maxWidth : VIEWPORT_LIMITS.maxHeight;
  const rounded = Math.round(value);
  const clamped = Math.min(max, Math.max(min, rounded));
  return { value: clamped, adjusted: clamped !== rounded, min, max };
}

/** Finds a preset matching a size (in either orientation, for rotatable devices). */
export function matchPreset(category: DeviceCategory, size: Size): DevicePreset | undefined {
  return PRESETS.find(
    (preset) =>
      preset.category === category &&
      ((preset.width === size.width && preset.height === size.height) ||
        (isRotatable(category) && preset.width === size.height && preset.height === size.width)),
  );
}

/** Applies a custom width and/or height. Recognises sizes that match a preset. */
export function resizeViewport(
  current: Viewport,
  category: DeviceCategory,
  size: Partial<Size>,
): Viewport {
  const width = size.width ?? current.width;
  const height = size.height ?? current.height;
  return { presetId: matchPreset(category, { width, height })?.id ?? null, width, height };
}

/** Back to the preset's native size, or the category default for custom sizes. */
export function resetViewport(current: Viewport, category: DeviceCategory): Viewport {
  const preset = findPreset(current.presetId);
  return preset && preset.category === category
    ? viewportFromPreset(preset)
    : defaultViewport(category);
}

export function isViewportAtDefault(current: Viewport, category: DeviceCategory): boolean {
  const reset = resetViewport(current, category);
  return (
    reset.presetId === current.presetId &&
    reset.width === current.width &&
    reset.height === current.height
  );
}

/** Repairs a possibly outdated or corrupted saved viewport. */
export function sanitizeViewport(value: unknown, category: DeviceCategory): Viewport {
  if (typeof value !== 'object' || value === null) return defaultViewport(category);
  const record = value as Record<string, unknown>;
  const width = clampDimension(Number(record.width), 'width');
  const height = clampDimension(Number(record.height), 'height');
  if (!width || !height) return defaultViewport(category);
  return resizeViewport({ presetId: null, width: width.value, height: height.value }, category, {});
}
