// Central application configuration. Values come from environment variables
// (see .env.example) — nothing site-specific is hard-coded anywhere else.

export const DEV_PREVIEW_ORIGIN = 'http://localhost:5174';

export interface AppConfig {
  /** Origin that serves uploaded websites, e.g. "http://localhost:5174". */
  previewOrigin: string;
}

interface ConfigInput {
  previewOrigin: string | undefined;
  isDev: boolean;
  appOrigin: string;
}

/**
 * Validates and normalises the preview origin.
 * Throws a clear error if it is missing (in production), malformed, or the
 * same as the app's own origin — which would break the security isolation.
 */
export function resolvePreviewOrigin({ previewOrigin, isDev, appOrigin }: ConfigInput): string {
  const raw = previewOrigin?.trim() || (isDev ? DEV_PREVIEW_ORIGIN : '');
  if (!raw) {
    throw new Error('VITE_PREVIEW_ORIGIN is not set. See .env.example.');
  }

  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error(`VITE_PREVIEW_ORIGIN is not a valid URL: "${raw}"`);
  }

  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new Error(`VITE_PREVIEW_ORIGIN must use http or https: "${raw}"`);
  }

  if (url.origin === appOrigin) {
    throw new Error(
      'VITE_PREVIEW_ORIGIN must differ from the app origin, otherwise uploaded ' +
        'websites would not be isolated from the simulator.',
    );
  }

  return url.origin;
}

export const config: AppConfig = {
  previewOrigin: resolvePreviewOrigin({
    previewOrigin: import.meta.env.VITE_PREVIEW_ORIGIN,
    isDev: import.meta.env.DEV,
    appOrigin: window.location.origin,
  }),
};
