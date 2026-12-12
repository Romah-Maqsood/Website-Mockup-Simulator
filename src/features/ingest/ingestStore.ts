import { create } from 'zustand';
import type { IncomingUpload } from './classifyDrop';
import { ingestUpload } from './ingest';
import { IngestError, type IngestedSite, type IngestProgress } from './types';

export type IngestOutcome =
  { status: 'ready' } | { status: 'failed'; reason: string } | { status: 'cancelled' };

interface IngestState {
  /** The upload being read right now. */
  job: { name: string; progress: IngestProgress } | null;
  /** The website that is open. Kept in memory only, until projects can be saved. */
  site: IngestedSite | null;
  /** Reads an upload, replacing any upload still in progress. */
  start: (upload: IncomingUpload) => Promise<IngestOutcome>;
  /** Stops the upload in progress; whatever was open stays open. */
  cancel: () => void;
  setEntry: (path: string) => void;
  /** Closes the website and stops any upload. */
  clear: () => void;
}

const UNEXPECTED =
  'The files couldn’t be read. They may have been moved, changed or deleted. Please try again.';

/** The running upload. Results from any other one are out of date and ignored. */
let current: AbortController | null = null;

export const useIngestStore = create<IngestState>()((set, get) => ({
  job: null,
  site: null,

  start: async (upload) => {
    current?.abort();
    const controller = new AbortController();
    current = controller;
    const { name } = upload;
    set({ job: { name, progress: { step: 'reading', fraction: null } } });

    try {
      const site = await ingestUpload(upload, {
        signal: controller.signal,
        onProgress: (progress) => {
          if (current === controller) set({ job: { name, progress } });
        },
      });
      if (current !== controller) return { status: 'cancelled' };
      set({ job: null, site });
      return { status: 'ready' };
    } catch (error) {
      if (current !== controller) return { status: 'cancelled' };
      set({ job: null });
      if (error instanceof IngestError) return { status: 'failed', reason: error.message };
      console.error(error);
      return { status: 'failed', reason: UNEXPECTED };
    }
  },

  cancel: () => {
    current?.abort();
    current = null;
    set({ job: null });
  },

  setEntry: (path) => {
    const { site } = get();
    if (site?.entryCandidates.includes(path)) set({ site: { ...site, entryPath: path } });
  },

  clear: () => {
    get().cancel();
    set({ site: null });
  },
}));
