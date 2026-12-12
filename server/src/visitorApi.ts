import { isToken, type TicketReply, type VisitReply } from '../../shared/shareLinks.ts';
import type { ServerEnv } from './env.ts';
import { HttpError, ipOf, json, noContent, readCookie, readJson } from './http.ts';
import { openShareLink } from './shareLinks.ts';
import { createTicket, findVisit, listVisitConcepts, startVisit, VISIT_MS } from './visits.ts';

const cookieName = (token: string) => `visit-${token}`;

const reply = (body: VisitReply, status = 200, headers: Record<string, string> = {}) =>
  json(body, status, headers);

// Never says why: that would help someone who is guessing.
const denied = () => reply({ status: 'denied' }, 403);

async function currentVisit(request: Request, env: ServerEnv, token: string, now: number) {
  const secret = readCookie(request, cookieName(token));
  return secret ? findVisit(env, token, secret, now) : null;
}

/** Opens a client link, or continues the visit if this browser already has one. */
async function open(request: Request, env: ServerEnv, now: number): Promise<Response> {
  const { token, password } = await readJson(request);
  if (!isToken(token)) return denied();

  const current = await currentVisit(request, env, token, now);
  if (current) {
    const concepts = await listVisitConcepts(env, token);
    return reply({ status: 'granted', name: current.name, concepts });
  }

  const result = await openShareLink(env.db, { token, password, ip: ipOf(request) }, now);
  if (result.status === 'password-required') return reply({ status: 'password-required' });
  if (result.status === 'denied') return denied();

  const { secret } = await startVisit(env, token, now);
  const concepts = await listVisitConcepts(env, token);
  return reply({ status: 'granted', name: result.link.name, concepts }, 200, {
    'Set-Cookie':
      `${cookieName(token)}=${secret}; Path=/api/visit; ` +
      `Max-Age=${VISIT_MS / 1000}; HttpOnly; Secure; SameSite=Strict`,
  });
}

/**
 * Answers everything under /api/visit. Only opening a link can start a visit, so
 * a page that's merely left open never uses up a view.
 */
export async function visitorApi(
  request: Request,
  path: string,
  env: ServerEnv,
  now: number,
): Promise<Response> {
  if (request.method === 'POST' && path === '/api/visit') return open(request, env, now);
  if (request.method === 'POST' && (path === '/api/visit/ticket' || path === '/api/visit/check')) {
    const { token } = await readJson(request);
    const current = isToken(token) && (await currentVisit(request, env, token, now));
    if (!current) return denied();
    if (path === '/api/visit/check') return noContent();
    const body: TicketReply = { ticket: await createTicket(env, current.id, now) };
    return json(body);
  }
  throw new HttpError(404, 'That doesn’t exist.');
}
