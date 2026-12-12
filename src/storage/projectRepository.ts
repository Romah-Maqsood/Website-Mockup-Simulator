import type { IngestedSite } from '../features/ingest/types';
import { UserError } from '../errors';
import { openDatabase, type Database } from './db';
import type { Project, ProjectRepository, UploadProject, UrlProject } from './types';

const filesOf = (projectId: string) =>
  // Arrays sort after strings, so this covers every path of the project.
  IDBKeyRange.bound([projectId], [projectId, []]);

function startTransaction(db: Database) {
  return db.transaction(['projects', 'files'], 'readwrite');
}
type Transaction = ReturnType<typeof startTransaction>;

/** Runs all changes in one transaction: if anything fails, nothing is changed. */
async function change(
  work: (tx: Transaction) => Promise<unknown>,
  signal?: AbortSignal,
): Promise<void> {
  signal?.throwIfAborted();
  const tx = startTransaction(await openDatabase());
  const abort = () => {
    try {
      tx.abort();
    } catch {
      // Already finished.
    }
  };
  signal?.addEventListener('abort', abort);
  if (signal?.aborted) abort();
  try {
    await Promise.all([work(tx), tx.done]);
  } catch (error) {
    abort();
    tx.done.catch(() => {}); // Reported through the error below.
    signal?.throwIfAborted();
    // When a full disk ends the transaction, the reason is on the transaction itself.
    if ([error, tx.error].some((e) => (e as Error | null)?.name === 'QuotaExceededError')) {
      throw new UserError(
        'There isn’t enough storage space for this website. Delete a project you no longer need, or free up disk space.',
      );
    }
    throw error;
  } finally {
    signal?.removeEventListener('abort', abort);
  }
}

async function getProject(tx: Transaction, projectId: string): Promise<Project> {
  const project = await tx.objectStore('projects').get(projectId);
  if (!project) throw new UserError('This project no longer exists.');
  return project;
}

function addFiles(tx: Transaction, projectId: string, site: IngestedSite): Promise<unknown> {
  const store = tx.objectStore('files');
  // `async` turns a file that can't be stored into a rejection like any other, so
  // Promise.all also takes care of the files queued before it.
  return Promise.all(site.files.map(async (file) => store.put({ ...file, projectId })));
}

const contentOf = (site: IngestedSite) => ({
  pages: site.entryCandidates,
  fileCount: site.files.length,
  totalBytes: site.totalBytes,
  warnings: site.warnings,
  contentId: crypto.randomUUID(),
});

const newProject = (name: string) => {
  const now = Date.now();
  return { id: crypto.randomUUID(), name, createdAt: now, updatedAt: now };
};

/** Keeps projects in this browser's IndexedDB. */
export const projectRepository: ProjectRepository = {
  async list() {
    const projects = await (await openDatabase()).getAll('projects');
    return projects.sort((a, b) => b.createdAt - a.createdAt || a.name.localeCompare(b.name));
  },

  async listFiles(projectId) {
    return (await openDatabase()).getAll('files', filesOf(projectId));
  },

  async addUrl(name, url) {
    const project: UrlProject = { ...newProject(name), kind: 'url', url };
    await change((tx) => tx.objectStore('projects').put(project));
    return project;
  },

  async addUpload(name, site, signal) {
    const project: UploadProject = {
      ...newProject(name),
      kind: 'upload',
      entryPath: site.entryPath,
      ...contentOf(site),
    };
    await change(
      (tx) =>
        Promise.all([tx.objectStore('projects').put(project), addFiles(tx, project.id, site)]),
      signal,
    );
    return project;
  },

  async replaceFiles(projectId, site, signal) {
    await change(async (tx) => {
      const project = await getProject(tx, projectId);
      if (project.kind !== 'upload') throw new Error('Only uploaded projects have files');
      const { entryPath } = project;
      const keepsEntry = entryPath !== null && site.entryCandidates.includes(entryPath);
      await Promise.all([
        tx.objectStore('files').delete(filesOf(projectId)),
        addFiles(tx, projectId, site),
        tx.objectStore('projects').put({
          ...project,
          ...contentOf(site),
          entryPath: keepsEntry ? entryPath : site.entryPath,
          updatedAt: Date.now(),
        }),
      ]);
    }, signal);
  },

  async rename(projectId, name) {
    await change(async (tx) => {
      const project = await getProject(tx, projectId);
      await tx.objectStore('projects').put({ ...project, name, updatedAt: Date.now() });
    });
  },

  async setEntry(projectId, entryPath) {
    await change(async (tx) => {
      const project = await getProject(tx, projectId);
      if (project.kind !== 'upload' || !project.pages.includes(entryPath)) {
        throw new UserError('That page is no longer part of this project.');
      }
      await tx.objectStore('projects').put({ ...project, entryPath, updatedAt: Date.now() });
    });
  },

  async remove(projectId) {
    await change((tx) =>
      Promise.all([
        tx.objectStore('projects').delete(projectId),
        tx.objectStore('files').delete(filesOf(projectId)),
      ]),
    );
  },
};
