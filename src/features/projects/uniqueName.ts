export const MAX_NAME_LENGTH = 80;

/** Adds a number when the name is taken: "index", "index 2", "index 3". */
export function uniqueName(wanted: string, taken: readonly string[]): string {
  const base = wanted.trim().slice(0, MAX_NAME_LENGTH) || 'Untitled';
  const used = new Set(taken.map((name) => name.toLowerCase()));
  let name = base;
  for (let number = 2; used.has(name.toLowerCase()); number += 1) {
    const suffix = ` ${number}`;
    name = base.slice(0, MAX_NAME_LENGTH - suffix.length) + suffix;
  }
  return name;
}
