import { isToken, type VisitReply } from '../../shared/shareLinks.ts';
import type { ServerEnv } from './env.ts';
import { ipOf, json, readCookie, readJson } from './http.ts';
import { openShareLink } from './shareLinks.ts';
import { createTicket, findVisit, listVisitConcepts, startVisit, VISIT_MS } from './visits.ts';

const cookieName = (token: string) => `visit-${token}`;

const reply = (body: VisitReply, status = 200, headers: Record<string, string> = {}) =>
  json(body, status, headers);

/** Opens a client link, or continues the visit if this browser already has one. */
export async function visit(request: Request, env: ServerEnv, now: number): Promise<Response> {
  const { token, password } = await readJson(request);
  // Never says why: that would help someone who is guessing.
  if (!isToken(token)) return reply({ status: 'denied' }, 403);

  const known = readCookie(request, cookieName(token));
  let visitId = known && (await findVisit(env, token, known, now));
  const headers: Record<string, string> = {};

  if (!visitId) {
    const result = await openShareLink(env.db, { token, password, ip: ipOf(request) }, now);
    if (result.status === 'password-required') return reply({ status: 'password-required' });
    if (result.status === 'denied') return reply({ status: 'denied' }, 403);

    const started = await startVisit(env, token, now);
    visitId = started.id;
    headers['Set-Cookie'] =
      `${cookieName(token)}=${started.secret}; Path=/api/visit; ` +
      `Max-Age=${VISIT_MS / 1000}; HttpOnly; Secure; SameSite=Strict`;
  }

  const ticket = await createTicket(env, visitId, now);
  const concepts = await listVisitConcepts(env, token);
  return reply({ status: 'granted', visitId, ticket, concepts }, 200, headers);
}
