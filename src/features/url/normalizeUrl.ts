/**
 * Turns what the user typed into a safe, absolute http(s) URL, or explains
 * what is wrong with it.
 */

export type UrlResult = { ok: true; url: string; name: string } | { ok: false; reason: string };

// "javascript:", "https://" are schemes; "localhost:3000" (a colon then a port) is not.
const HAS_SCHEME = /^[a-z][a-z\d+.-]*:(?!\d)/i;
const LOCAL_HOST = /^(localhost|127\.\d+\.\d+\.\d+|\[::1\])(:\d+)?(\/|$)/i;
const IPV4 = /^\d{1,3}(\.\d{1,3}){3}$/;

export function normalizeUrl(input: string, appOrigin: string): UrlResult {
  const trimmed = input.trim();
  if (!trimmed) return { ok: false, reason: 'Enter a website address.' };

  // "example.com" → "https://example.com"; local servers usually run on plain http.
  const withScheme = HAS_SCHEME.test(trimmed)
    ? trimmed
    : `${LOCAL_HOST.test(trimmed) ? 'http' : 'https'}://${trimmed}`;

  let url: URL;
  try {
    url = new URL(withScheme);
  } catch {
    return { ok: false, reason: 'That doesn’t look like a web address, e.g. example.com.' };
  }

  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    return { ok: false, reason: 'Only http:// and https:// addresses can be previewed.' };
  }

  const host = url.hostname;
  const isLocal = host === 'localhost' || host === '[::1]' || IPV4.test(host);
  if (!isLocal && !host.includes('.')) {
    return { ok: false, reason: 'Include the full domain name, e.g. example.com.' };
  }

  if (url.origin === appOrigin) {
    return { ok: false, reason: 'That’s the simulator itself. Enter the address of another site.' };
  }

  return { ok: true, url: url.href, name: host.replace(/^www\./, '') };
}
