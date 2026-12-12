import { describe, expect, it } from 'vitest';
import { VIEWPORT_LIMITS } from '../../../shared/limits';
import {
  DEFAULT_PRESET_ID,
  DEVICE_CATEGORIES,
  PRESETS,
  defaultPreset,
  presetLabel,
  presetsFor,
} from './presets';

describe('presets', () => {
  it('have unique ids', () => {
    const ids = PRESETS.map((preset) => preset.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('fit within the allowed viewport range', () => {
    for (const preset of PRESETS) {
      expect(preset.width).toBeGreaterThanOrEqual(VIEWPORT_LIMITS.minWidth);
      expect(preset.width).toBeLessThanOrEqual(VIEWPORT_LIMITS.maxWidth);
      expect(preset.height).toBeGreaterThanOrEqual(VIEWPORT_LIMITS.minHeight);
      expect(preset.height).toBeLessThanOrEqual(VIEWPORT_LIMITS.maxHeight);
    }
  });

  it('are landscape for desktops and portrait for tablets and phones', () => {
    for (const preset of PRESETS) {
      if (preset.category === 'desktop') expect(preset.width).toBeGreaterThan(preset.height);
      else expect(preset.height).toBeGreaterThan(preset.width);
    }
  });

  it('have no duplicate sizes within a category', () => {
    for (const category of DEVICE_CATEGORIES) {
      const sizes = presetsFor(category).map((preset) => `${preset.width}x${preset.height}`);
      expect(new Set(sizes).size).toBe(sizes.length);
    }
  });

  it('define a valid default for every category', () => {
    for (const category of DEVICE_CATEGORIES) {
      expect(defaultPreset(category).id).toBe(DEFAULT_PRESET_ID[category]);
      expect(defaultPreset(category).category).toBe(category);
    }
  });

  it('format labels with their size', () => {
    expect(presetLabel(defaultPreset('mobile'))).toBe('Phone · 390 × 844');
  });
});
