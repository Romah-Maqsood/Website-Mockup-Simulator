import { beforeEach, describe, expect, it } from 'vitest';
import { sanitizeDeviceState, useDeviceStore } from './deviceStore';
import { defaultViewport } from './viewport';

const state = () => useDeviceStore.getState();
const current = () => state().viewports[state().category];

describe('deviceStore', () => {
  beforeEach(() => {
    useDeviceStore.setState(sanitizeDeviceState(undefined));
  });

  it('starts on the default desktop', () => {
    expect(state().category).toBe('desktop');
    expect(current()).toEqual(defaultViewport('desktop'));
    expect(state().zoom).toBe('fit');
  });

  it('remembers each category’s viewport separately', () => {
    state().setCategory('mobile');
    state().rotate();
    state().setCategory('desktop');
    state().setCategory('mobile');
    expect(current()).toMatchObject({ width: 844, height: 390 });
  });

  it('does not rotate desktops', () => {
    state().rotate();
    expect(current()).toEqual(defaultViewport('desktop'));
  });

  it('selecting a preset switches to its category', () => {
    state().selectPreset('tablet-768');
    expect(state().category).toBe('tablet');
    expect(current()).toEqual({ presetId: 'tablet-768', width: 768, height: 1024 });
  });

  it('ignores unknown presets', () => {
    state().selectPreset('nope');
    expect(current()).toEqual(defaultViewport('desktop'));
  });

  it('resizes and resets', () => {
    state().resize({ width: 1000 });
    expect(current()).toEqual({ presetId: null, width: 1000, height: 900 });
    state().reset();
    expect(current()).toEqual(defaultViewport('desktop'));
  });
});

describe('sanitizeDeviceState', () => {
  it('falls back to defaults for garbage', () => {
    expect(sanitizeDeviceState('garbage')).toEqual({
      category: 'desktop',
      viewports: {
        desktop: defaultViewport('desktop'),
        tablet: defaultViewport('tablet'),
        mobile: defaultViewport('mobile'),
      },
      zoom: 'fit',
    });
  });

  it('keeps valid saved values', () => {
    const restored = sanitizeDeviceState({
      category: 'tablet',
      zoom: 0.5,
      viewports: { tablet: { presetId: 'tablet-768', width: 1024, height: 768 } },
    });
    expect(restored.category).toBe('tablet');
    expect(restored.zoom).toBe(0.5);
    expect(restored.viewports.tablet).toEqual({
      presetId: 'tablet-768',
      width: 1024,
      height: 768,
    });
  });

  it('rejects unknown zoom levels', () => {
    expect(sanitizeDeviceState({ zoom: 7 }).zoom).toBe('fit');
  });
});
