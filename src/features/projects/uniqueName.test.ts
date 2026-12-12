import { describe, expect, it } from 'vitest';
import { MAX_NAME_LENGTH, uniqueName } from './uniqueName';

describe('uniqueName', () => {
  it('keeps free names and numbers taken ones, ignoring case', () => {
    expect(uniqueName('Shop', ['Blog'])).toBe('Shop');
    expect(uniqueName('Shop', ['shop'])).toBe('Shop 2');
    expect(uniqueName('Shop', ['Shop', 'Shop 2'])).toBe('Shop 3');
  });

  it('handles empty and very long names', () => {
    expect(uniqueName('  ', [])).toBe('Untitled');
    expect(uniqueName('x'.repeat(500), [])).toHaveLength(MAX_NAME_LENGTH);
    const longest = 'x'.repeat(MAX_NAME_LENGTH);
    expect(uniqueName(longest, [longest])).toBe(`${longest.slice(0, -2)} 2`);
  });
});
