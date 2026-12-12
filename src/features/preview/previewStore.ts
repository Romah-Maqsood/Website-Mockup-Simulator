import { create } from 'zustand';
import { config } from '../../config';
import { messageFor } from '../../errors';
import type { Project, UploadProject } from '../../storage/types';
import { sitePath } from '../../../shared/sitePath';
import { prepareSite } from './previewBridge';

/** What the device frame shows. */
export interface PreviewSource {
  kind: Project['kind'];
  url: string;
  /** Display name, e.g. "example.com". */
  name: string;
  /** Shown in the desktop browser's address bar. */
  address: string;
}

/** Whether an uploaded website's files are ready to be shown. */
export type SiteStatus =
  | { contentId: string; step: 'preparing'; /** 0 to 1. */ fraction: number }
  | { contentId: string; step: 'ready' }
  | { contentId: string; step: 'failed'; reason: string };

interface PreviewState {
  /** Incremented to force the preview to reload. */
  reloadToken: number;
  /** The scale the mockup is currently displayed at (for the status bar). */
  displayScale: number;
  /** The uploaded website last opened. */
  site: SiteStatus | null;
  reload: () => void;
  setDisplayScale: (scale: number) => void;
  /** Gets an uploaded website ready. Also needed before a reload. */
  prepare: (project: UploadProject) => Promise<void>;
}

let latestPrepare = 0;

export const usePreviewStore = create<PreviewState>()((set) => ({
  reloadToken: 0,
  displayScale: 1,
  site: null,
  reload: () => set((state) => ({ reloadToken: state.reloadToken + 1 })),
  setDisplayScale: (displayScale) => set({ displayScale }),

  prepare: async (project) => {
    latestPrepare += 1;
    const thisPrepare = latestPrepare;
    const { contentId } = project;
    // Another website may have been opened in the meantime.
    const update = (site: SiteStatus) => {
      if (thisPrepare === latestPrepare) set({ site });
    };

    update({ contentId, step: 'preparing', fraction: 0 });
    try {
      await prepareSite(project, (fraction) => update({ contentId, step: 'preparing', fraction }));
      update({ contentId, step: 'ready' });
    } catch (error) {
      update({
        contentId,
        step: 'failed',
        reason: messageFor(error, 'The website couldn’t be opened. Please try again.'),
      });
    }
  },
}));

/** The page an uploaded website opens on: the chosen one, or else the likeliest. */
export function startPageOf(project: UploadProject): string {
  return project.entryPath ?? project.pages[0] ?? '';
}

export function sourceOf(project: Project): PreviewSource {
  const { kind, name } = project;
  if (kind === 'url') {
    const { url } = project;
    return { kind, name, url, address: url.replace(/^https?:\/\//, '').replace(/\/$/, '') };
  }
  const page = startPageOf(project);
  return {
    kind,
    name,
    url: config.previewOrigin + sitePath(project.contentId, page),
    address: `${name}/${page}`,
  };
}

/** Opens a website in a normal browser tab, isolated from the simulator. */
export function openInNewTab(source: PreviewSource) {
  window.open(source.url, '_blank', 'noopener,noreferrer');
}
