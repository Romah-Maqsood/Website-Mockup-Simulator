import { describe, expect, it } from 'vitest';
import { isBridgeRequest } from './protocol.ts';

describe('isBridgeRequest', () => {
  const file = { path: 'index.html', mime: 'text/html', blob: new Blob(['x']) };

  it.each([
    { type: 'hello' },
    { type: 'prepare', contentId: 'abc-123' },
    { type: 'store', contentId: 'abc-123', files: [file] },
    { type: 'prune', keep: [] },
  ])('accepts $type', (message) => expect(isBridgeRequest(message)).toBe(true));

  it.each([
    null,
    'hello',
    { type: 'delete-everything' },
    { type: 'prepare' },
    { type: 'prepare', contentId: '../other' },
    { type: 'store', contentId: 'abc', files: [{ ...file, blob: 'text' }] },
    { type: 'store', contentId: 'abc', files: [null] },
    { type: 'prune', keep: 'all' },
  ])('rejects %j', (message) => expect(isBridgeRequest(message)).toBe(false));
});
