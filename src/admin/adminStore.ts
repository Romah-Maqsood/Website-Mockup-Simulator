import { create } from 'zustand';
import {
  checkShareLinkInput,
  type AccessLogEntry,
  type SharedProject,
  type ShareLink,
  type ShareLinkInput,
} from '../../shared/shareLinks';
import { messageFor, UserError } from '../errors';
import type { UploadProject } from '../storage/types';
import { toast } from '../ui/toastStore';
import { adminApi, LoggedOutError } from './adminApi';
import { isUpToDate, shareProject } from './shareProject';

interface UploadStatus {
  projectId: string;
  projectName: string;
  fraction: number;
  cancel: () => void;
}

/** The form's contents. The end is worked out when the link is created, not before the upload. */
export interface LinkDraft extends Omit<ShareLinkInput, 'expiresAt' | 'allowedConcepts'> {
  expiresAt: (now: number) => number;
  projects: UploadProject[];
}

interface AdminState {
  status: 'checking' | 'logged-out' | 'ready' | 'failed';
  /** Why the panel couldn't be loaded. */
  problem: string | null;
  links: ShareLink[];
  shared: SharedProject[];
  /** The upload that's running, if any. */
  upload: UploadStatus | null;

  load: () => Promise<void>;
  logIn: (passphrase: string) => Promise<void>;
  logOut: () => Promise<void>;
  createLink: (draft: LinkDraft) => Promise<ShareLink>;
  revokeLink: (token: string) => Promise<void>;
  listLog: (token: string) => Promise<AccessLogEntry[]>;
  /** Sends the latest version of a project that's already shared. */
  updateShared: (project: UploadProject) => Promise<void>;
  removeShared: (projectId: string) => Promise<void>;
}

const loggedOut = (): Partial<AdminState> => ({
  status: 'logged-out',
  problem: null,
  links: [],
  shared: [],
});

export const useAdminStore = create<AdminState>()((set, get) => {
  /** Shows the login screen when the server says the session is over. */
  const guarded = async <T>(work: () => Promise<T>): Promise<T> => {
    try {
      return await work();
    } catch (error) {
      if (error instanceof LoggedOutError) set(loggedOut());
      throw error;
    }
  };

  const refresh = async () => {
    const [links, shared] = await Promise.all([adminApi.listLinks(), adminApi.listShared()]);
    set({ status: 'ready', problem: null, links, shared });
  };

  const upload = async (projects: UploadProject[]) => {
    if (get().upload) throw new UserError('Wait until the current upload has finished.');
    const controller = new AbortController();
    try {
      for (const project of projects) {
        const report = (fraction: number) =>
          set({
            upload: {
              projectId: project.id,
              projectName: project.name,
              fraction,
              cancel: () => controller.abort(),
            },
          });
        report(0);
        const before = get().shared.find((shared) => shared.projectId === project.id);
        const after = await shareProject(project, before, {
          signal: controller.signal,
          onProgress: report,
        });
        set(({ shared }) => ({
          shared: [after, ...shared.filter((item) => item.projectId !== project.id)],
        }));
      }
    } finally {
      set({ upload: null });
    }
  };

  return {
    status: 'checking',
    problem: null,
    links: [],
    shared: [],
    upload: null,

    load: async () => {
      try {
        await refresh();
      } catch (error) {
        if (error instanceof LoggedOutError) {
          set(loggedOut());
          return;
        }
        const problem = messageFor(error, 'Something went wrong.');
        // Keeps showing what's there if only a refresh failed.
        if (get().status === 'ready') toast.error('Couldn’t refresh', problem);
        else set({ status: 'failed', problem });
      }
    },

    logIn: async (passphrase) => {
      await adminApi.logIn(passphrase);
      await refresh();
    },

    logOut: async () => {
      get().upload?.cancel();
      await guarded(adminApi.logOut);
      set(loggedOut());
    },

    createLink: ({ projects, expiresAt, ...details }) =>
      guarded(async () => {
        const build = () => {
          const now = Date.now();
          const check = checkShareLinkInput(
            {
              ...details,
              expiresAt: expiresAt(now),
              allowedConcepts: projects.map(({ id, name }) => ({ projectId: id, name })),
            },
            now,
          );
          if (!check.ok) throw new UserError(check.reason);
          return check.input;
        };
        build(); // Reports mistakes before a long upload, not after.
        const { shared } = get();
        await upload(
          projects.filter(
            (project) =>
              !isUpToDate(
                project,
                shared.find((item) => item.projectId === project.id),
              ),
          ),
        );
        const link = await adminApi.createLink(build());
        set(({ links }) => ({ links: [link, ...links] }));
        return link;
      }),

    revokeLink: (token) =>
      guarded(async () => {
        await adminApi.revokeLink(token);
        set(({ links }) => ({
          links: links.map((link) => (link.token === token ? { ...link, revoked: true } : link)),
        }));
      }),

    listLog: (token) => guarded(() => adminApi.listLog(token)),

    updateShared: (project) => guarded(() => upload([project])),

    removeShared: (projectId) =>
      guarded(async () => {
        await adminApi.removeShared(projectId);
        set(({ shared }) => ({ shared: shared.filter((item) => item.projectId !== projectId) }));
      }),
  };
});
