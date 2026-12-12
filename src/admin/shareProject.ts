import { contentType } from '../../shared/contentType';
import { MAX_SHARED_FILE_BYTES } from '../../shared/limits';
import type { SharedProject } from '../../shared/shareLinks';
import { UserError } from '../errors';
import { startPageOf } from '../features/preview/previewStore';
import { projectRepository } from '../storage/projectRepository';
import type { UploadProject } from '../storage/types';
import { adminApi } from './adminApi';

/** Browsers send about this many requests to one server at a time anyway. */
const SIMULTANEOUS_UPLOADS = 6;

interface ShareOptions {
  signal: AbortSignal;
  /** Receives 0 to 1. */
  onProgress: (fraction: number) => void;
}

/** Whether the server's copy is what the project looks like now. */
export function isUpToDate(project: UploadProject, shared: SharedProject | undefined): boolean {
  return shared?.contentId === project.contentId && shared.entryPath === startPageOf(project);
}

/** Copies a project to the server, so links can show it. Only sends what's needed. */
export async function shareProject(
  project: UploadProject,
  shared: SharedProject | undefined,
  { signal, onProgress }: ShareOptions,
): Promise<SharedProject> {
  const { id: projectId, contentId } = project;
  const entryPath = startPageOf(project);
  if (shared?.contentId === contentId) {
    // Only the start page changed.
    return adminApi.publish({ projectId, contentId }, { entryPath, fileCount: shared.fileCount });
  }

  const files = await projectRepository.listFiles(projectId);
  const tooLarge = files.find((file) => file.size > MAX_SHARED_FILE_BYTES);
  if (tooLarge) {
    throw new UserError(
      `“${tooLarge.path}” in “${project.name}” is larger than 100 MB, the most that can be shared.`,
    );
  }

  // Stops the other uploads when one fails.
  const failed = new AbortController();
  const either = AbortSignal.any([signal, failed.signal]);
  const total = files.reduce((sum, file) => sum + file.size, 0) || 1;
  let sent = 0;
  const queue = files.values();
  const uploadNext = async () => {
    for (const { path, blob, mime } of queue) {
      either.throwIfAborted();
      const type = await contentType({ blob, mime });
      await adminApi.putFile({ projectId, contentId, path }, blob, type, either);
      sent += blob.size;
      onProgress(sent / total);
    }
  };

  try {
    await Promise.all(Array.from({ length: SIMULTANEOUS_UPLOADS }, uploadNext));
    signal.throwIfAborted();
    return await adminApi.publish({ projectId, contentId }, { entryPath, fileCount: files.length });
  } catch (error) {
    failed.abort();
    // Don't leave half a project behind. If an older copy is shared, it stays:
    // the next upload cleans up.
    if (!shared) await adminApi.removeShared(projectId).catch(() => {});
    throw error;
  }
}
