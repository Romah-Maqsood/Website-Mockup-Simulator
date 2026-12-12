import { describe, expect, it } from 'vitest';
import { FALLBACK_MIME, isUnrecognisedType, mimeFor } from './mime.ts';

describe('mimeFor', () => {
  it('goes by the last extension, ignoring case', () => {
    expect(mimeFor('css/APP.MIN.CSS')).toBe('text/css');
    expect(mimeFor('js/app.mjs')).toBe('text/javascript');
  });

  it('falls back for unknown, missing and misleading extensions', () => {
    for (const path of ['a.xyz', 'LICENSE', 'v1.css/file', 'a.constructor']) {
      expect(mimeFor(path)).toBe(FALLBACK_MIME);
    }
  });
});

describe('isUnrecognisedType', () => {
  it('only flags unknown extensions', () => {
    expect(isUnrecognisedType('contact.php')).toBe(true);
    expect(isUnrecognisedType('LICENSE')).toBe(false);
    expect(isUnrecognisedType('.htaccess')).toBe(false);
  });
});
