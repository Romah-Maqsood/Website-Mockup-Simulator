import type { D1Database } from '@cloudflare/workers-types';
import {
  isToken,
  SHARE_LIMITS,
  statusOf,
  type AccessLogEntry,
  type SharedConcept,
  type ShareLink,
  type ShareLinkInput,
} from '../../shared/shareLinks.ts';
import { hashPassword, verifyPassword } from './passwords.ts';

// Client links in the database: creating, listing and revoking them, and
// deciding whether a visitor gets in.

/** After this many password attempts, a link refuses more until the time is over. */
export const MAX_ATTEMPTS = 10;
export const ATTEMPTS_WINDOW_MS = 15 * 60 * 1000;
const LOG_ENTRIES_SHOWN = 100;

interface LinkRow {
  token: string;
  name: string;
  password_hash: string | null;
  expires_at: number;
  max_views: number | null;
  current_views: number;
  revoked: number;
  created_at: number;
  last_accessed_at: number | null;
}

interface ConceptRow {
  token: string;
  project_id: string;
  name: string;
}

function toLink(row: LinkRow, concepts: readonly ConceptRow[]): ShareLink {
  return {
    token: row.token,
    name: row.name,
    hasPassword: row.password_hash !== null,
    expiresAt: row.expires_at,
    allowedConcepts: concepts
      .filter((concept) => concept.token === row.token)
      .map((concept): SharedConcept => ({ projectId: concept.project_id, name: concept.name })),
    maxViews: row.max_views,
    currentViews: row.current_views,
    revoked: row.revoked === 1,
    createdAt: row.created_at,
    lastAccessedAt: row.last_accessed_at,
  };
}

/** Saves a new link. The input must have passed checkShareLinkInput. */
export async function createShareLink(
  db: D1Database,
  input: ShareLinkInput,
  now: number,
): Promise<ShareLink> {
  const token = crypto.randomUUID();
  const passwordHash = input.password === null ? null : await hashPassword(input.password);
  // A batch is one transaction: the link and its concepts are saved together or not at all.
  await db.batch([
    db
      .prepare(
        `INSERT INTO share_links (token, name, password_hash, expires_at, max_views, created_at)
         VALUES (?, ?, ?, ?, ?, ?)`,
      )
      .bind(token, input.name, passwordHash, input.expiresAt, input.maxViews, now),
    ...input.allowedConcepts.map((concept, position) =>
      db
        .prepare(
          `INSERT INTO share_link_concepts (token, project_id, name, position)
           VALUES (?, ?, ?, ?)`,
        )
        .bind(token, concept.projectId, concept.name, position),
    ),
  ]);
  return {
    token,
    name: input.name,
    hasPassword: passwordHash !== null,
    expiresAt: input.expiresAt,
    allowedConcepts: input.allowedConcepts,
    maxViews: input.maxViews,
    currentViews: 0,
    revoked: false,
    createdAt: now,
    lastAccessedAt: null,
  };
}

/** All links, newest first. */
export async function listShareLinks(db: D1Database): Promise<ShareLink[]> {
  const [links, concepts] = await Promise.all([
    db.prepare('SELECT * FROM share_links ORDER BY created_at DESC, token').all<LinkRow>(),
    db.prepare('SELECT * FROM share_link_concepts ORDER BY position').all<ConceptRow>(),
  ]);
  return links.results.map((row) => toLink(row, concepts.results));
}

/** The latest visits and wrong passwords of a link, newest first. */
export async function listAccessLog(db: D1Database, token: string): Promise<AccessLogEntry[]> {
  const { results } = await db
    .prepare('SELECT at, ip, outcome FROM access_log WHERE token = ? ORDER BY id DESC LIMIT ?')
    .bind(token, LOG_ENTRIES_SHOWN)
    .all<AccessLogEntry>();
  return results;
}

/** Ends a link for good. Returns whether the link exists. */
export async function revokeShareLink(db: D1Database, token: string): Promise<boolean> {
  const { meta } = await db
    .prepare('UPDATE share_links SET revoked = 1 WHERE token = ?')
    .bind(token)
    .run();
  return meta.changes > 0;
}

async function findLink(db: D1Database, token: string) {
  const row = await db
    .prepare('SELECT * FROM share_links WHERE token = ?')
    .bind(token)
    .first<LinkRow>();
  if (!row) return null;
  const { results } = await db
    .prepare('SELECT * FROM share_link_concepts WHERE token = ? ORDER BY position')
    .bind(token)
    .all<ConceptRow>();
  return { link: toLink(row, results), passwordHash: row.password_hash };
}

/**
 * Counts an attempt before the password is checked, so that many guesses sent
 * at the same moment can't get past the limit. Returns false when it's reached.
 */
async function claimAttempt(db: D1Database, token: string, now: number): Promise<boolean> {
  const windowStart = now - ATTEMPTS_WINDOW_MS;
  const { meta } = await db
    .prepare(
      `UPDATE share_links SET
         attempts = CASE WHEN attempts_since <= ?1 THEN 1 ELSE attempts + 1 END,
         attempts_since = CASE WHEN attempts_since <= ?1 THEN ?2 ELSE attempts_since END
       WHERE token = ?3 AND (attempts_since <= ?1 OR attempts < ?4)`,
    )
    .bind(windowStart, now, token, MAX_ATTEMPTS)
    .run();
  return meta.changes > 0;
}

/** The same rules as statusOf, checked by the database at the moment a view is counted. */
const IS_ACTIVE = `token = ?1 AND revoked = 0 AND expires_at > ?2
  AND (max_views IS NULL OR current_views < max_views)`;

/** Counts and logs one view, unless the link has just stopped being active. */
async function claimView(
  db: D1Database,
  token: string,
  ip: string | null,
  now: number,
): Promise<boolean> {
  // One transaction, so two visitors can't both take the last view.
  const results = await db.batch([
    db
      .prepare(
        `INSERT INTO access_log (token, at, ip, outcome)
         SELECT token, ?2, ?3, 'granted' FROM share_links WHERE ${IS_ACTIVE}`,
      )
      .bind(token, now, ip),
    db
      .prepare(
        `UPDATE share_links
         SET current_views = current_views + 1, last_accessed_at = ?2, attempts = 0
         WHERE ${IS_ACTIVE}`,
      )
      .bind(token, now),
  ]);
  return results[1]!.meta.changes > 0;
}

export interface Visit {
  token: unknown;
  /** Undefined when the visitor hasn't been asked for one yet. */
  password?: unknown;
  ip: string | null;
}

export type VisitResult =
  | { status: 'granted'; link: ShareLink }
  | { status: 'password-required' }
  /** The reason is for the server only. Visitors always see the same message. */
  | { status: 'denied'; reason: DenialReason };

export type DenialReason =
  'unknown-token' | 'expired' | 'used-up' | 'revoked' | 'wrong-password' | 'too-many-attempts';

const denied = (reason: DenialReason): VisitResult => ({ status: 'denied', reason });

/** Decides whether a visitor may open a link. Being let in counts as one view. */
export async function openShareLink(
  db: D1Database,
  { token, password, ip }: Visit,
  now: number,
): Promise<VisitResult> {
  if (!isToken(token)) return denied('unknown-token');
  const found = await findLink(db, token);
  if (!found) return denied('unknown-token');
  const { link, passwordHash } = found;

  const status = statusOf(link, now);
  if (status !== 'active') return denied(status);

  if (passwordHash !== null) {
    if (password === undefined) return { status: 'password-required' };
    if (!(await claimAttempt(db, token, now))) return denied('too-many-attempts');
    const isRight =
      typeof password === 'string' &&
      password.length <= SHARE_LIMITS.passwordMax &&
      (await verifyPassword(password, passwordHash));
    if (!isRight) {
      await db
        .prepare(
          `INSERT INTO access_log (token, at, ip, outcome) VALUES (?, ?, ?, 'wrong-password')`,
        )
        .bind(token, now, ip)
        .run();
      return denied('wrong-password');
    }
  }

  if (!(await claimView(db, token, ip, now))) {
    // It changed while the password was being checked.
    const latest = await findLink(db, token);
    const reason = latest ? statusOf(latest.link, now) : 'active';
    return denied(reason === 'active' ? 'unknown-token' : reason);
  }
  return {
    status: 'granted',
    link: { ...link, currentViews: link.currentViews + 1, lastAccessedAt: now },
  };
}
