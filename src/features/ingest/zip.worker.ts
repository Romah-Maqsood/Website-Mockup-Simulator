// Extracts ZIPs on a background thread, so large ones don't freeze the interface.
import { readZip } from './readZip';
import { IngestError } from './types';
import type { ZipWorkerMessage } from './zipMessages';

const send = (message: ZipWorkerMessage) => self.postMessage(message);

self.onmessage = async (event: MessageEvent<File>) => {
  try {
    const result = await readZip(event.data, {
      onProgress: (progress) => send({ type: 'progress', progress }),
    });
    send({ type: 'done', result });
  } catch (error) {
    const expected = error instanceof IngestError;
    if (!expected) console.error(error);
    send({ type: 'error', message: expected ? error.message : null });
  }
};
