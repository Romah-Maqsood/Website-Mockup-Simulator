import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  THEME_STORAGE_KEY,
  initTheme,
  readStoredPreference,
  resolveTheme,
  useThemeStore,
} from './themeStore';

function mockSystemDark(isDark: boolean) {
  const listeners = new Set<() => void>();
  const query = {
    matches: isDark,
    addEventListener: (_: string, listener: () => void) => listeners.add(listener),
    removeEventListener: (_: string, listener: () => void) => listeners.delete(listener),
  };
  vi.stubGlobal('matchMedia', () => query);
  return {
    change(nowDark: boolean) {
      query.matches = nowDark;
      listeners.forEach((listener) => listener());
    },
  };
}

describe('themeStore', () => {
  beforeEach(() => {
    localStorage.clear();
    delete document.documentElement.dataset.theme;
    useThemeStore.setState({ preference: 'system', resolved: 'light' });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('defaults to following the system', () => {
    expect(readStoredPreference()).toBe('system');
  });

  it('ignores invalid stored values', () => {
    localStorage.setItem(THEME_STORAGE_KEY, 'purple');
    expect(readStoredPreference()).toBe('system');
  });

  it('applies and remembers an explicit choice', () => {
    useThemeStore.getState().setPreference('dark');
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark');
    expect(useThemeStore.getState().resolved).toBe('dark');
  });

  it('resolves "system" from the operating system setting', () => {
    mockSystemDark(true);
    expect(resolveTheme('system')).toBe('dark');
    mockSystemDark(false);
    expect(resolveTheme('system')).toBe('light');
  });

  it('follows operating-system changes only while set to "system"', () => {
    const system = mockSystemDark(false);
    const cleanup = initTheme();
    expect(document.documentElement.dataset.theme).toBe('light');

    system.change(true);
    expect(document.documentElement.dataset.theme).toBe('dark');

    useThemeStore.getState().setPreference('light');
    system.change(true);
    expect(document.documentElement.dataset.theme).toBe('light');
    cleanup();
  });
});
