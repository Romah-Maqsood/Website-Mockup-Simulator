// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { contentType } from './siteCache';

const typeOf = (mime: string, ...parts: BlobPart[]) =>
  contentType({ path: 'x', mime, blob: new Blob(parts) });

describe('contentType', () => {
  it('labels UTF-8 text', async () => {
    expect(await typeOf('text/html', 'Héllo')).toBe('text/html; charset=utf-8');
    expect(await typeOf('image/svg+xml', '<svg/>')).toBe('image/svg+xml; charset=utf-8');
  });

  it('leaves older encodings to the page’s own declaration', async () => {
    expect(await typeOf('text/html', new Uint8Array([72, 0xe9, 108]))).toBe('text/html');
  });

  it('doesn’t label binary files', async () => {
    expect(await typeOf('image/png', 'x')).toBe('image/png');
  });
});
