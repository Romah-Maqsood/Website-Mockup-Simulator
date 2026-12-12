/** A problem whose message may be shown to the admin. */
export class HttpError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
  }
}

export function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...headers },
  });
}

export function noContent(headers: Record<string, string> = {}): Response {
  return new Response(null, { status: 204, headers: { 'Cache-Control': 'no-store', ...headers } });
}

const MAX_JSON_LENGTH = 64 * 1024;

export async function readJson(request: Request): Promise<Record<string, unknown>> {
  const tooLarge = new HttpError(413, 'The request is too large.');
  if (Number(request.headers.get('content-length')) > MAX_JSON_LENGTH) throw tooLarge;
  const text = await request.text();
  if (text.length > MAX_JSON_LENGTH) throw tooLarge;
  try {
    const value: unknown = JSON.parse(text);
    if (typeof value === 'object' && value !== null) return value as Record<string, unknown>;
  } catch {
    // Handled below.
  }
  throw new HttpError(400, 'The request isn’t valid.');
}

export function readCookie(request: Request, name: string): string | null {
  for (const part of (request.headers.get('cookie') ?? '').split(';')) {
    const separator = part.indexOf('=');
    if (separator > 0 && part.slice(0, separator).trim() === name) {
      return part.slice(separator + 1).trim();
    }
  }
  return null;
}

/** The visitor's address. Cloudflare sets this header itself; visitors can't fake it. */
export function ipOf(request: Request): string | null {
  return request.headers.get('cf-connecting-ip');
}
