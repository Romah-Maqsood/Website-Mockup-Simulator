import type {
  AccessLogEntry,
  SharedProject,
  ShareLink,
  ShareLinkInput,
} from '../../shared/shareLinks';
import { encodePath } from '../../shared/sitePath';
import { UserError } from '../errors';

/** The admin isn't logged in, or no longer. */
export class LoggedOutError extends UserError {
  override name = 'LoggedOutError';
}

interface CallOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE';
  json?: unknown;
  body?: Blob;
  contentType?: string;
  signal?: AbortSignal;
}

async function call(path: string, options: CallOptions = {}): Promise<unknown> {
  const { method = 'GET', json, body, contentType = 'application/json', signal } = options;
  const hasBody = json !== undefined || body !== undefined;
  let response: Response;
  try {
    response = await fetch(`/api/admin/${path}`, {
      method,
      body: body ?? (json === undefined ? undefined : JSON.stringify(json)),
      headers: hasBody ? { 'Content-Type': contentType } : undefined,
      signal,
    });
  } catch (error) {
    signal?.throwIfAborted();
    console.error(error);
    throw new UserError('The server can’t be reached. Check that it’s running, then try again.');
  }
  if (response.ok && response.status === 204) return undefined;

  const answer = (await response.json().catch(() => null)) as { error?: string } | null;
  if (response.ok && answer !== null) return answer;
  const message = answer?.error ?? 'The server gave an unexpected answer. Try again.';
  throw response.status === 401 ? new LoggedOutError(message) : new UserError(message);
}

/** The admin side of the server in server/src/adminApi.ts. */
export const adminApi = {
  checkSession: () => call('session'),
  logIn: (passphrase: string) => call('login', { method: 'POST', json: { passphrase } }),
  logOut: () => call('logout', { method: 'POST' }),

  listLinks: () => call('links') as Promise<ShareLink[]>,
  createLink: (input: ShareLinkInput) =>
    call('links', { method: 'POST', json: input }) as Promise<ShareLink>,
  revokeLink: (token: string) => call(`links/${token}/revoke`, { method: 'POST' }),
  listLog: (token: string) => call(`links/${token}/log`) as Promise<AccessLogEntry[]>,

  listShared: () => call('projects') as Promise<SharedProject[]>,
  removeShared: (projectId: string) => call(`projects/${projectId}`, { method: 'DELETE' }),
  putFile: (
    target: { projectId: string; contentId: string; path: string },
    body: Blob,
    contentType: string,
    signal: AbortSignal,
  ) =>
    call(`projects/${target.projectId}/${target.contentId}/files/${encodePath(target.path)}`, {
      method: 'PUT',
      body,
      contentType,
      signal,
    }),
  publish: (
    target: { projectId: string; contentId: string },
    details: { entryPath: string; fileCount: number },
  ) =>
    call(`projects/${target.projectId}/${target.contentId}/publish`, {
      method: 'POST',
      json: details,
    }) as Promise<SharedProject>,
};
