import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { projectRepository } from '../../storage/projectRepository';
import type { Project } from '../../storage/types';
import type { IngestedSite } from '../ingest/types';
import { uniqueName } from './uniqueName';

interface ProjectState {
  /** "failed" means the browser's storage couldn't be opened. */
  status: 'loading' | 'ready' | 'failed';
  /** Newest first. */
  projects: Project[];
  /** Last project chosen; remembered between visits. Use useActiveProject to read it. */
  activeId: string | null;
  /** Reads the saved projects again, e.g. after a change in another tab. */
  load: () => Promise<void>;
  select: (id: string) => void;
  addUrl: (url: string, name: string) => Promise<void>;
  addUpload: (site: IngestedSite, signal?: AbortSignal) => Promise<void>;
  replaceFiles: (id: string, site: IngestedSite, signal?: AbortSignal) => Promise<void>;
  rename: (id: string, name: string) => Promise<void>;
  setEntry: (id: string, entryPath: string) => Promise<void>;
  remove: (id: string) => Promise<void>;
}

/** Asks the browser not to clear saved projects when the disk gets full. */
function requestPersistence() {
  navigator.storage?.persist?.().catch(() => {});
}

let latestLoad = 0;

export const useProjectStore = create<ProjectState>()(
  persist(
    (set, get) => {
      const nameFor = (wanted: string) =>
        uniqueName(
          wanted,
          get().projects.map((project) => project.name),
        );

      return {
        status: 'loading',
        projects: [],
        activeId: null,

        load: async () => {
          latestLoad += 1;
          const thisLoad = latestLoad;
          try {
            const projects = await projectRepository.list();
            // A newer load has fresher results.
            if (thisLoad === latestLoad) set({ status: 'ready', projects });
          } catch (error) {
            console.error(error);
            if (get().status !== 'ready') set({ status: 'failed' });
          }
        },

        select: (id) => set({ activeId: id }),

        addUrl: async (url, name) => {
          const existing = get().projects.find(
            (project) => project.kind === 'url' && project.url === url,
          );
          if (existing) {
            set({ activeId: existing.id });
            return;
          }
          const project = await projectRepository.addUrl(nameFor(name), url);
          requestPersistence();
          await get().load();
          set({ activeId: project.id });
        },

        addUpload: async (site, signal) => {
          const project = await projectRepository.addUpload(nameFor(site.name), site, signal);
          if (signal?.aborted) {
            // Cancelled just as the save finished: honour it all the same.
            await projectRepository.remove(project.id);
            signal.throwIfAborted();
          }
          requestPersistence();
          await get().load();
          set({ activeId: project.id });
        },

        replaceFiles: async (id, site, signal) => {
          await projectRepository.replaceFiles(id, site, signal);
          await get().load();
          set({ activeId: id });
        },

        rename: async (id, name) => {
          await projectRepository.rename(id, name);
          await get().load();
        },

        setEntry: async (id, entryPath) => {
          await projectRepository.setEntry(id, entryPath);
          await get().load();
        },

        remove: async (id) => {
          await projectRepository.remove(id);
          await get().load();
        },
      };
    },
    {
      name: 'wms-projects',
      version: 1,
      partialize: ({ activeId }) => ({ activeId }),
      merge: (saved, current) => {
        const activeId = (saved as { activeId?: unknown } | undefined)?.activeId;
        return { ...current, activeId: typeof activeId === 'string' ? activeId : null };
      },
    },
  ),
);

/** The open project. There is always one, as long as any project exists. */
export function useActiveProject(): Project | null {
  return useProjectStore(
    ({ projects, activeId }) =>
      projects.find((project) => project.id === activeId) ?? projects[0] ?? null,
  );
}
