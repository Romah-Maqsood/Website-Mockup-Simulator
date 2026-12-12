import { checkShareLinkInput, isProjectId, isToken } from '../../shared/shareLinks.ts';
import { logIn, logOut, requireAdmin } from './adminAuth.ts';
import type { ServerEnv } from './env.ts';
import { HttpError, json, noContent, readJson } from './http.ts';
import {
  listSharedProjects,
  publishProject,
  removeSharedProject,
  storeFile,
} from './sharedProjects.ts';
import { createShareLink, listAccessLog, listShareLinks, revokeShareLink } from './shareLinks.ts';

const notFound = () => new HttpError(404, 'That doesn’t exist.');

async function createLink(request: Request, env: ServerEnv, now: number): Promise<Response> {
  const check = checkShareLinkInput(await readJson(request), now);
  if (!check.ok) throw new HttpError(400, check.reason);
  const shared = new Set((await listSharedProjects(env)).map((project) => project.projectId));
  const missing = check.input.allowedConcepts.find((concept) => !shared.has(concept.projectId));
  if (missing) throw new HttpError(409, `“${missing.name}” hasn’t been uploaded for sharing yet.`);
  return json(await createShareLink(env.db, check.input, now), 201);
}

async function links(
  request: Request,
  [token, action, ...rest]: string[],
  env: ServerEnv,
  now: number,
): Promise<Response> {
  const { method } = request;
  if (token === undefined) {
    if (method === 'GET') return json(await listShareLinks(env.db));
    if (method === 'POST') return createLink(request, env, now);
  } else if (isToken(token) && rest.length === 0) {
    if (method === 'GET' && action === 'log') return json(await listAccessLog(env.db, token));
    if (method === 'POST' && action === 'revoke' && (await revokeShareLink(env.db, token))) {
      return noContent();
    }
  }
  throw notFound();
}

async function projects(
  request: Request,
  [projectId, contentId, action, ...path]: string[],
  env: ServerEnv,
  now: number,
): Promise<Response> {
  const { method } = request;
  if (projectId === undefined) {
    if (method === 'GET') return json(await listSharedProjects(env));
  } else if (isProjectId(projectId)) {
    if (contentId === undefined && method === 'DELETE') {
      await removeSharedProject(env, projectId);
      return noContent();
    }
    if (isProjectId(contentId)) {
      if (method === 'PUT' && action === 'files') {
        await storeFile(env, { projectId, contentId, path: path.join('/') }, request);
        return noContent();
      }
      if (method === 'POST' && action === 'publish' && path.length === 0) {
        const details = await readJson(request);
        return json(await publishProject(env, { projectId, contentId }, details, now));
      }
    }
  }
  throw notFound();
}

/** Answers everything under /api/admin/. */
export async function adminApi(
  request: Request,
  url: URL,
  env: ServerEnv,
  now: number,
): Promise<Response> {
  let segments: string[];
  try {
    segments = url.pathname.split('/').slice(3).map(decodeURIComponent);
  } catch {
    throw notFound();
  }
  const [area, ...rest] = segments;
  const isPost = request.method === 'POST' && rest.length === 0;
  if (area === 'login' && isPost) return logIn(request, env, now);

  // Everything below is for the admin only.
  await requireAdmin(request, env, now);
  if (area === 'logout' && isPost) return logOut(request, env);
  if (area === 'session' && request.method === 'GET') return noContent();
  if (area === 'links') return links(request, rest, env, now);
  if (area === 'projects') return projects(request, rest, env, now);
  throw notFound();
}
