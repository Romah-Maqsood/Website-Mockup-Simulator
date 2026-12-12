// Runs in a hidden frame inside the simulator. Receives the files of uploaded
// websites and stores them where the Service Worker can serve them.
import { isBridgeRequest, type BridgeReply, type BridgeRequest } from '../../shared/protocol';
import { appOrigin } from './appOrigin';
import { registerWorker } from './registerWorker';
import { isStored, pruneSites, storeSite } from './siteCache';

async function handle(
  request: BridgeRequest,
  reply: (message: BridgeReply) => void,
): Promise<boolean> {
  switch (request.type) {
    case 'hello':
      return false;
    case 'prepare':
      await registerWorker();
      return isStored(request.contentId);
    case 'store': {
      const { contentId, files } = request;
      const store = () =>
        storeSite(contentId, files, (fraction) => reply({ type: 'progress', fraction }));
      try {
        await store();
      } catch (error) {
        if (!isStorageFull(error)) throw error;
        // These are only copies: make room by dropping the other websites'.
        await pruneSites([contentId]);
        await store();
      }
      return true;
    }
    case 'prune':
      await pruneSites(request.keep);
      return false;
  }
}

const isStorageFull = (error: unknown) =>
  error instanceof Error && error.name === 'QuotaExceededError';

window.addEventListener('message', async (event) => {
  // Only the simulator may give instructions, and only with a well-formed message.
  if (event.origin !== appOrigin || event.source !== window.parent) return;
  const port = event.ports[0];
  if (!port || !isBridgeRequest(event.data)) return;

  const reply = (message: BridgeReply) => port.postMessage(message);
  try {
    reply({ type: 'done', stored: await handle(event.data, reply) });
  } catch (error) {
    console.error(error);
    reply({ type: 'failed', reason: isStorageFull(error) ? 'storage-full' : 'unexpected' });
  }
});
