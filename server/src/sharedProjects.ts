import type { R2Object, ReadableStream as WorkerStream } from '@cloudflare/workers-types';
import { MAX_EXTRACTED_BYTES, MAX_FILE_COUNT } from '../../shared/limits.ts';
import { mimeFor } from '../../shared/mime.ts';
import { normalizePath } from '../../shared/normalizePath.ts';
import type { SharedProject } from '../../shared/shareLinks.ts';
import type { ServerEnv } from './env.ts';
import { HttpError } from './http.ts';

// The files of shared projects. An upload gets its own folder and only becomes
// visible once it's complete, so clients never see a half-replaced website.

/** The most Cloudflare accepts in one request on its free and Pro plans. */
export const MAX_SHARED_FILE_BYTES = 100 * 1000 * 1000;
/** File storage allows 1,024 bytes for the ids and the path together. */
const MAX_PATH_BYTES = 850;
const DELETE_BATCH = 1000;

export const fileKey = (projectId: string, contentId: string, path: string) =>
  `${projectId}/${contentId}/${path.normalize('NFC')}`;

export async function storeFile(
  env: ServerEnv,
  target: { projectId: string; contentId: string; path: string },
  request: Request,
): Promise<void> {
  const { projectId, contentId, path } = target;
  const normalized = normalizePath(path);
  if (
    !normalized.ok ||
    normalized.path !== path ||
    new TextEncoder().encode(path.normalize('NFC')).length > MAX_PATH_BYTES
  ) {
    throw new HttpError(400, `The file “${path}” has an address that can’t be used.`);
  }
  const length = request.headers.get('content-length');
  if (length === null) throw new HttpError(411, 'The size of the file is missing.');
  if (Number(length) > MAX_SHARED_FILE_BYTES) {
    throw new HttpError(413, `“${path}” is larger than 100 MB, the most that can be shared.`);
  }
  await env.files.put(
    fileKey(projectId, contentId, path),
    // Passed on as it arrives, so large files don't fill the memory.
    (request.body as unknown as WorkerStream | null) ?? '',
    { httpMetadata: { contentType: request.headers.get('content-type') ?? mimeFor(path) } },
  );
}

async function listFiles({ files }: ServerEnv, prefix: string): Promise<R2Object[]> {
  const found: R2Object[] = [];
  let cursor: string | undefined;
  do {
    const page = await files.list({ prefix, cursor });
    found.push(...page.objects);
    cursor = page.truncated ? page.cursor : undefined;
  } while (cursor);
  return found;
}

async function deleteFiles({ files }: ServerEnv, objects: R2Object[]): Promise<void> {
  const keys = objects.map((object) => object.key);
  for (let start = 0; start < keys.length; start += DELETE_BATCH) {
    await files.delete(keys.slice(start, start + DELETE_BATCH));
  }
}

/** Makes a finished upload the version clients see, and removes everything older. */
export async function publishProject(
  env: ServerEnv,
  { projectId, contentId }: { projectId: string; contentId: string },
  { entryPath, fileCount }: { entryPath?: unknown; fileCount?: unknown },
  now: number,
): Promise<SharedProject> {
  const all = await listFiles(env, `${projectId}/`);
  const folder = fileKey(projectId, contentId, '');
  const current = all.filter((file) => file.key.startsWith(folder));
  const totalBytes = current.reduce((sum, file) => sum + file.size, 0);

  if (current.length === 0 || current.length !== fileCount) {
    throw new HttpError(409, 'Some files didn’t arrive. Share the project again.');
  }
  if (current.length > MAX_FILE_COUNT || totalBytes > MAX_EXTRACTED_BYTES) {
    throw new HttpError(413, 'This project is too large to share.');
  }
  if (
    typeof entryPath !== 'string' ||
    !current.some((file) => file.key === fileKey(projectId, contentId, entryPath))
  ) {
    throw new HttpError(409, 'The start page isn’t one of the project’s files.');
  }

  await env.db
    .prepare(
      `INSERT INTO shared_projects
         (project_id, content_id, entry_path, file_count, total_bytes, uploaded_at)
       VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT (project_id) DO UPDATE SET
         content_id = excluded.content_id, entry_path = excluded.entry_path,
         file_count = excluded.file_count, total_bytes = excluded.total_bytes,
         uploaded_at = excluded.uploaded_at`,
    )
    .bind(projectId, contentId, entryPath, current.length, totalBytes, now)
    .run();
  // Also clears away uploads that were interrupted.
  await deleteFiles(
    env,
    all.filter((file) => !file.key.startsWith(folder)),
  );
  return {
    projectId,
    contentId,
    entryPath,
    fileCount: current.length,
    totalBytes,
    uploadedAt: now,
  };
}

export async function listSharedProjects({ db }: ServerEnv): Promise<SharedProject[]> {
  const { results } = await db
    .prepare(
      `SELECT project_id AS projectId, content_id AS contentId, entry_path AS entryPath,
         file_count AS fileCount, total_bytes AS totalBytes, uploaded_at AS uploadedAt
       FROM shared_projects ORDER BY uploaded_at DESC`,
    )
    .all<SharedProject>();
  return results;
}

/** Removes the shared copy. Links to the project stay, but no longer show it. */
export async function removeSharedProject(env: ServerEnv, projectId: string): Promise<void> {
  // First the database, so nobody is sent to files that are being deleted.
  await env.db.prepare('DELETE FROM shared_projects WHERE project_id = ?').bind(projectId).run();
  await deleteFiles(env, await listFiles(env, `${projectId}/`));
}
