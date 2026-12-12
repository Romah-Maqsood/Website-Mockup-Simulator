import { describe, expect, it } from 'vitest';
import { DEV_PREVIEW_ORIGIN, resolvePreviewOrigin } from './config';

const appOrigin = 'http://localhost:5173';

describe('resolvePreviewOrigin', () => {
  it('uses the configured origin and strips any path', () => {
    expect(
      resolvePreviewOrigin({
        previewOrigin: 'https://preview.example.com/some/path',
        isDev: false,
        appOrigin,
      }),
    ).toBe('https://preview.example.com');
  });

  it('falls back to the dev origin during development', () => {
    expect(resolvePreviewOrigin({ previewOrigin: undefined, isDev: true, appOrigin })).toBe(
      DEV_PREVIEW_ORIGIN,
    );
  });

  it('requires a value in production', () => {
    expect(() => resolvePreviewOrigin({ previewOrigin: '', isDev: false, appOrigin })).toThrow(
      /not set/,
    );
  });

  it('rejects invalid URLs and non-http protocols', () => {
    expect(() =>
      resolvePreviewOrigin({ previewOrigin: 'not a url', isDev: false, appOrigin }),
    ).toThrow(/not a valid URL/);
    expect(() =>
      resolvePreviewOrigin({ previewOrigin: 'ftp://example.com', isDev: false, appOrigin }),
    ).toThrow(/http or https/);
  });

  it('rejects the app origin itself (no isolation)', () => {
    expect(() =>
      resolvePreviewOrigin({ previewOrigin: appOrigin, isDev: true, appOrigin }),
    ).toThrow(/must differ/);
  });
});
