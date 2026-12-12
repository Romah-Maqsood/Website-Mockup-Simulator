import type { TicketReply, VisitReply } from '../../shared/shareLinks';
import { UserError } from '../errors';

/** The link doesn't work, or no longer. The server never says why. */
export class DeniedError extends UserError {
  override name = 'DeniedError';

  constructor() {
    super('Access denied');
  }
}

async function post(path: string, body: object): Promise<Response> {
  const unreachable = () => new UserError('The page can’t be reached right now. Please try again.');
  let response: Response;
  try {
    response = await fetch(`/api/visit${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  } catch (error) {
    console.error(error);
    throw unreachable();
  }
  if (response.status === 403) throw new DeniedError();
  if (!response.ok) throw unreachable();
  return response;
}

/** Browsers may load a page ahead of time, before anyone decides to look at it. */
async function untilShown(): Promise<void> {
  if (!(document as { prerendering?: boolean }).prerendering) return;
  await new Promise((resolve) =>
    document.addEventListener('prerenderingchange', resolve, { once: true }),
  );
}

const opening = new Map<string, Promise<Exclude<VisitReply, { status: 'denied' }>>>();

/**
 * Opens a link. This can count as a view, so asking again while the first
 * request is still going on waits for that one instead.
 */
export function openVisit(token: string, password?: string) {
  const key = `${token} ${password ?? ''}`;
  let request = opening.get(key);
  if (!request) {
    request = untilShown()
      .then(() => post('', { token, password }))
      .then((response) => response.json())
      .finally(() => opening.delete(key));
    opening.set(key, request);
  }
  return request;
}

let lastTicket: Promise<unknown> = Promise.resolve();

/**
 * Gets a ticket to open a concept with. One at a time: each new ticket replaces
 * the one before it, so the last to ask must also be the last to be answered.
 */
export function getTicket(token: string): Promise<string> {
  const request = lastTicket.then(async () => {
    const response = await post('/ticket', { token });
    return ((await response.json()) as TicketReply).ticket;
  });
  lastTicket = request.catch(() => {});
  return request;
}

/** Fails with DeniedError once the link has ended. Never counts as a view. */
export async function checkVisit(token: string): Promise<void> {
  await post('/check', { token });
}
