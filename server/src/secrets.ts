const toHex = (bytes: Uint8Array) =>
  [...bytes].map((byte) => byte.toString(16).padStart(2, '0')).join('');

/** A random value nobody can guess, for cookies and tickets. */
export function createSecret(): string {
  return toHex(crypto.getRandomValues(new Uint8Array(32)));
}

/** A quick hash. Fine for random secrets, but not for passwords (see passwords.ts). */
export async function hashSecret(secret: string): Promise<string> {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(secret));
  return toHex(new Uint8Array(hash));
}
