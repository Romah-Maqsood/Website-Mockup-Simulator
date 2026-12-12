import type { IngestProgress, ReadResult } from './types';

/** Messages the ZIP worker sends back to the app. */
export type ZipWorkerMessage =
  | { type: 'progress'; progress: IngestProgress }
  | { type: 'done'; result: ReadResult }
  /** `message` is null for unexpected errors that have no user-facing text. */
  | { type: 'error'; message: string | null };
