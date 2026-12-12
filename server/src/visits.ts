import type { ServerEnv } from './env.ts';
import { createSecret, hashSecret } from './secrets.ts';

// A visit starts when a client is let in. Every file request is checked against
// it and its link, so revoking a link works at once, also for open pages.

export const VISIT_MS = 8 * 60 * 60 * 1000;
export const TICKET_MS = 60 * 1000;

/** Whether the link of a visit still works. Its view has already been counted. */
const STILL_OPEN = `visits.expires_at > ?1 AND share_links.revoked = 0
  AND share_links.expires_at > ?1`;

export interface VisitConcept {
  projectId: string;
  name: string;
  entryPath: string;
}

/** Starts a visit. The secret goes into a cookie on the app's origin. */
export async function startVisit(
  { db }: ServerEnv,
  token: string,
  now: number,
): Promise<{ id: string; secret: string }> {
  const id = crypto.randomUUID();
  const secret = createSecret();
  await db.batch([
    db.prepare('DELETE FROM visits WHERE expires_at <= ?').bind(now),
    db
      .prepare('INSERT INTO visits (id, token, secret_hash, expires_at) VALUES (?, ?, ?, ?)')
      .bind(id, token, await hashSecret(secret), now + VISIT_MS),
  ]);
  return { id, secret };
}

/** Finds the visit to continue after a reload. */
export async function findVisit(
  { db }: ServerEnv,
  token: string,
  secret: string,
  now: number,
): Promise<string | null> {
  const row = await db
    .prepare(
      `SELECT visits.id AS id FROM visits JOIN share_links ON share_links.token = visits.token
       WHERE ${STILL_OPEN} AND visits.token = ?2 AND visits.secret_hash = ?3`,
    )
    .bind(now, token, await hashSecret(secret))
    .first<{ id: string }>();
  return row?.id ?? null;
}

export async function createTicket({ db }: ServerEnv, id: string, now: number): Promise<string> {
  const ticket = createSecret();
  await db
    .prepare('UPDATE visits SET ticket_hash = ?, ticket_expires_at = ? WHERE id = ?')
    .bind(await hashSecret(ticket), now + TICKET_MS, id)
    .run();
  return ticket;
}

/** Trades a ticket, once, for the secret that opens the visit's files. */
export async function redeemTicket(
  { db }: ServerEnv,
  ticket: string,
  now: number,
): Promise<{ id: string; secret: string } | null> {
  const secret = createSecret();
  const row = await db
    .prepare(
      `UPDATE visits SET ticket_hash = NULL, file_secret_hash = ?
       WHERE ticket_hash = ? AND ticket_expires_at > ? RETURNING id`,
    )
    .bind(await hashSecret(secret), await hashSecret(ticket), now)
    .first<{ id: string }>();
  return row && { id: row.id, secret };
}

/** The concepts of a link that have files to show, in the admin's order. */
export async function listVisitConcepts({ db }: ServerEnv, token: string): Promise<VisitConcept[]> {
  const { results } = await db
    .prepare(
      `SELECT concepts.project_id AS projectId, concepts.name AS name,
         shared_projects.entry_path AS entryPath
       FROM share_link_concepts AS concepts
         JOIN shared_projects ON shared_projects.project_id = concepts.project_id
       WHERE concepts.token = ? ORDER BY concepts.position`,
    )
    .bind(token)
    .all<VisitConcept>();
  return results;
}

export interface OpenProject {
  contentId: string;
  entryPath: string;
}

/** Decides whether a file request may see a project. Runs for every single request. */
export async function findOpenProject(
  { db }: ServerEnv,
  { visitId, projectId, secret }: { visitId: string; projectId: string; secret: string },
  now: number,
): Promise<OpenProject | null> {
  return db
    .prepare(
      `SELECT shared_projects.content_id AS contentId, shared_projects.entry_path AS entryPath
       FROM visits
         JOIN share_links ON share_links.token = visits.token
         JOIN share_link_concepts AS concepts ON concepts.token = visits.token
         JOIN shared_projects ON shared_projects.project_id = concepts.project_id
       WHERE ${STILL_OPEN} AND visits.id = ?2 AND visits.file_secret_hash = ?3
         AND concepts.project_id = ?4`,
    )
    .bind(now, visitId, await hashSecret(secret), projectId)
    .first<OpenProject>();
}
