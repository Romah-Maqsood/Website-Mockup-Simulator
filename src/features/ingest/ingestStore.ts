import { create } from 'zustand';
import { messageFor } from '../../errors';
import type { IncomingUpload } from './classifyDrop';
import { ingestUpload } from './ingest';
import type { IngestedSite, IngestProgress } from './types';

export type IngestOutcome =
  { status: 'saved' } | { status: 'failed'; reason: string } | { status: 'cancelled' };

interface IngestState {
  /** The upload being read or saved right now. */
  job: { name: string; progress: IngestProgress } | null;
  /** Reads an upload and hands it to `save`, replacing any upload still in progress. */
  start: (
    upload: IncomingUpload,
    save: (site: IngestedSite, signal: AbortSignal) => Promise<void>,
  ) => Promise<IngestOutcome>;
  /** Stops the upload in progress. Nothing is kept of it. */
  cancel: () => void;
}

const UNEXPECTED =
  'The files couldn’t be read or saved. They may have been moved, changed or deleted. Please try again.';

/** The running upload. Results from any other one are out of date and ignored. */
let current: AbortController | null = null;

export const useIngestStore = create<IngestState>()((set) => ({
  job: null,

  start: async (upload, save) => {
    current?.abort();
    const controller = new AbortController();
    current = controller;
    const { signal } = controller;
    const onProgress = (progress: IngestProgress) => {
      if (current === controller) set({ job: { name: upload.name, progress } });
    };
    onProgress({ step: 'reading', fraction: null });

    try {
      const site = await ingestUpload(upload, { signal, onProgress });
      signal.throwIfAborted();
      onProgress({ step: 'saving', fraction: null });
      await save(site, signal);
      if (current === controller) set({ job: null });
      return { status: 'saved' };
    } catch (error) {
      if (current !== controller) return { status: 'cancelled' };
      set({ job: null });
      return { status: 'failed', reason: messageFor(error, UNEXPECTED) };
    }
  },

  cancel: () => {
    current?.abort();
    current = null;
    set({ job: null });
  },
}));
