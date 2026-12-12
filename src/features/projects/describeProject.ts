import { formatBytes } from '../../../shared/limits';
import type { Project } from '../../storage/types';
import { countFiles } from '../ingest/countFiles';

/** A short line of details about a project. */
export function describeProject(project: Project): string {
  return project.kind === 'url'
    ? project.url.replace(/^https?:\/\//, '').replace(/\/$/, '')
    : `${countFiles(project.fileCount)} · ${formatBytes(project.totalBytes)}`;
}
