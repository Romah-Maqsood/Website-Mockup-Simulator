import { IngestError, type IngestOptions, type ReadResult } from './types';
import type { ZipWorkerMessage } from './zipMessages';

/** Extracts a ZIP in a Web Worker. Aborting stops the worker immediately. */
export function readZipInWorker(
  file: File,
  { signal, onProgress }: IngestOptions = {},
): Promise<ReadResult> {
  return new Promise((resolve, reject) => {
    signal?.throwIfAborted();
    const worker = new Worker(new URL('./zip.worker.ts', import.meta.url), { type: 'module' });

    const stop = () => {
      worker.terminate();
      signal?.removeEventListener('abort', handleAbort);
    };
    const fail = (error: unknown) => {
      stop();
      reject(error);
    };
    const handleAbort = () => fail(signal?.reason);
    signal?.addEventListener('abort', handleAbort);

    worker.onmessage = ({ data }: MessageEvent<ZipWorkerMessage>) => {
      switch (data.type) {
        case 'progress':
          onProgress?.(data.progress);
          break;
        case 'done':
          stop();
          resolve(data.result);
          break;
        case 'error':
          fail(
            data.message === null
              ? new Error('The ZIP worker failed unexpectedly')
              : new IngestError(data.message),
          );
      }
    };
    worker.onerror = (event) => fail(new Error(event.message || 'The ZIP worker did not start'));
    worker.postMessage(file);
  });
}
