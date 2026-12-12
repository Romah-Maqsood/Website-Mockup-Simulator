import type { ServerEnv } from './env.ts';
import { HttpError, ipOf, noContent, readCookie, readJson } from './http.ts';
import { createSecret, hashSecret } from './secrets.ts';

export const MIN_PASSPHRASE_LENGTH = 12;
export const MAX_LOGIN_ATTEMPTS = 10;
export const LOGIN_WINDOW_MS = 15 * 60 * 1000;
export const SESSION_MS = 12 * 60 * 60 * 1000;

// "__Host-" makes browsers refuse this cookie from any other (sub)domain.
const COOKIE = '__Host-admin';
const cookie = (value: string, maxAgeMs: number) =>
  `${COOKIE}=${value}; Path=/; Max-Age=${maxAgeMs / 1000}; HttpOnly; Secure; SameSite=Strict`;

/** Includes the passphrase, so changing it ends all sessions. */
const sessionHash = (env: ServerEnv, secret: string) =>
  hashSecret(`${secret}:${env.adminPassphrase}`);

/** One connection can have a vast range of IPv6 addresses; only the first half is fixed. */
function connectionOf(ip: string | null): string {
  if (!ip?.includes(':')) return ip ?? 'unknown';
  return ip.split('::')[0]!.split(':').slice(0, 4).join(':');
}

/** Counts an attempt before checking it, so simultaneous guesses can't exceed the limit. */
async function claimAttempt({ db }: ServerEnv, connection: string, now: number): Promise<boolean> {
  const { meta } = await db
    .prepare(
      `INSERT INTO login_attempts (ip, attempts, since) VALUES (?1, 1, ?2)
       ON CONFLICT (ip) DO UPDATE SET
         attempts = CASE WHEN since <= ?3 THEN 1 ELSE attempts + 1 END,
         since = CASE WHEN since <= ?3 THEN ?2 ELSE since END
       WHERE since <= ?3 OR attempts < ?4`,
    )
    .bind(connection, now, now - LOGIN_WINDOW_MS, MAX_LOGIN_ATTEMPTS)
    .run();
  return meta.changes > 0;
}

export async function logIn(request: Request, env: ServerEnv, now: number): Promise<Response> {
  if (env.adminPassphrase.length < MIN_PASSPHRASE_LENGTH) {
    throw new HttpError(
      503,
      `The admin panel is off. Set ADMIN_PASSPHRASE to at least ${MIN_PASSPHRASE_LENGTH} characters, then restart the server.`,
    );
  }
  const { passphrase } = await readJson(request);
  const connection = connectionOf(ipOf(request));
  if (!(await claimAttempt(env, connection, now))) {
    throw new HttpError(429, 'Too many attempts. Wait 15 minutes, then try again.');
  }
  // Hashes are compared, so the time it takes says nothing about the passphrase.
  const isRight =
    typeof passphrase === 'string' &&
    (await hashSecret(passphrase)) === (await hashSecret(env.adminPassphrase));
  if (!isRight) throw new HttpError(401, 'That passphrase isn’t right.');

  const secret = createSecret();
  await env.db.batch([
    env.db
      .prepare('DELETE FROM login_attempts WHERE ip = ? OR since <= ?')
      .bind(connection, now - LOGIN_WINDOW_MS),
    env.db.prepare('DELETE FROM admin_sessions WHERE expires_at <= ?').bind(now),
    env.db
      .prepare('INSERT INTO admin_sessions (secret_hash, expires_at) VALUES (?, ?)')
      .bind(await sessionHash(env, secret), now + SESSION_MS),
  ]);
  return noContent({ 'Set-Cookie': cookie(secret, SESSION_MS) });
}

export async function logOut(request: Request, env: ServerEnv): Promise<Response> {
  await env.db
    .prepare('DELETE FROM admin_sessions WHERE secret_hash = ?')
    .bind(await sessionHash(env, readCookie(request, COOKIE) ?? ''))
    .run();
  return noContent({ 'Set-Cookie': cookie('', 0) });
}

export async function requireAdmin(request: Request, env: ServerEnv, now: number): Promise<void> {
  const secret = readCookie(request, COOKIE);
  const session =
    secret &&
    env.adminPassphrase.length >= MIN_PASSPHRASE_LENGTH &&
    (await env.db
      .prepare('SELECT 1 AS found FROM admin_sessions WHERE secret_hash = ? AND expires_at > ?')
      .bind(await sessionHash(env, secret), now)
      .first());
  if (!session) throw new HttpError(401, 'Log in to continue.');
}
