import { create } from 'zustand';

export type ThemePreference = 'light' | 'dark' | 'system';
export type ResolvedTheme = 'light' | 'dark';

/** Also read by the inline script in index.html; keep the two in sync. */
export const THEME_STORAGE_KEY = 'wms-theme';

const PREFERENCES: readonly ThemePreference[] = ['light', 'dark', 'system'];

function isPreference(value: unknown): value is ThemePreference {
  return typeof value === 'string' && (PREFERENCES as readonly string[]).includes(value);
}

function darkSchemeQuery(): MediaQueryList | null {
  return typeof window.matchMedia === 'function'
    ? window.matchMedia('(prefers-color-scheme: dark)')
    : null;
}

export function readStoredPreference(): ThemePreference {
  try {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
    return isPreference(stored) ? stored : 'system';
  } catch {
    return 'system'; // Storage can be unavailable (e.g. blocked by browser settings).
  }
}

export function resolveTheme(preference: ThemePreference): ResolvedTheme {
  if (preference !== 'system') return preference;
  return darkSchemeQuery()?.matches ? 'dark' : 'light';
}

function applyTheme(preference: ThemePreference): ResolvedTheme {
  const resolved = resolveTheme(preference);
  document.documentElement.dataset.theme = resolved;
  return resolved;
}

interface ThemeState {
  preference: ThemePreference;
  /** The theme actually shown, after resolving "system". */
  resolved: ResolvedTheme;
  setPreference: (preference: ThemePreference) => void;
}

export const useThemeStore = create<ThemeState>((set) => ({
  preference: readStoredPreference(),
  resolved: 'light',
  setPreference: (preference) => {
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, preference);
    } catch {
      // Not fatal: the choice simply won't survive a reload.
    }
    set({ preference, resolved: applyTheme(preference) });
  },
}));

/**
 * Applies the stored theme and follows operating-system changes while the
 * preference is "system". Returns a cleanup function.
 */
export function initTheme(): () => void {
  const { preference } = useThemeStore.getState();
  useThemeStore.setState({ resolved: applyTheme(preference) });

  const query = darkSchemeQuery();
  const handleChange = () => {
    if (useThemeStore.getState().preference === 'system') {
      useThemeStore.setState({ resolved: applyTheme('system') });
    }
  };
  query?.addEventListener('change', handleChange);
  return () => query?.removeEventListener('change', handleChange);
}
