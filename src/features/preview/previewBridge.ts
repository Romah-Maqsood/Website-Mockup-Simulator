import { config } from '../../config';
import { UserError } from '../../errors';
import type { BridgeReply, BridgeRequest } from '../../../shared/protocol';
import { projectRepository } from '../../storage/projectRepository';
import type { UploadProject } from '../../storage/types';

// Hands uploaded websites to the preview host, through its bridge page in a
// hidden frame. Replies are only ever progress and results, never instructions:
// uploaded websites run on the same origin as the bridge, so it isn't trusted.

const HELLO_TIMEOUT_MS = 8_000;
const PREPARE_TIMEOUT_MS = 20_000;

const notResponding = () =>
  new UserError(
    'The preview server isn’t responding. Check that it’s running (“npm run dev” starts it), then try again.',
  );

interface RequestOptions {
  timeoutMs?: number;
  onProgress?: (fraction: number) => void;
}

/** Sends one request and resolves to whether the website is stored on the preview host. */
function request(
  bridge: Window,
  message: BridgeRequest,
  { timeoutMs, onProgress }: RequestOptions = {},
): Promise<boolean> {
  return new Promise((resolve, reject) => {
    const { port1, port2 } = new MessageChannel();
    const timer =
      timeoutMs === undefined
        ? undefined
        : window.setTimeout(() => finish(() => reject(notResponding())), timeoutMs);
    const finish = (settle: () => void) => {
      window.clearTimeout(timer);
      port1.close();
      settle();
    };

    port1.onmessage = ({ data }: MessageEvent<BridgeReply>) => {
      switch (data.type) {
        case 'progress':
          onProgress?.(data.fraction);
          break;
        case 'done':
          finish(() => resolve(data.stored));
          break;
        case 'failed':
          finish(() =>
            reject(
              data.reason === 'storage-full'
                ? new UserError('There isn’t enough storage space to preview this website.')
                : new Error('The preview host reported an unexpected problem'),
            ),
          );
      }
    };
    bridge.postMessage(message, config.previewOrigin, [port2]);
  });
}

let connection: Promise<Window> | null = null;

async function openBridge(): Promise<Window> {
  const frame = document.createElement('iframe');
  frame.src = `${config.previewOrigin}/bridge.html`;
  frame.hidden = true;
  frame.title = 'Preview file transfer';
  // Websites can reach this frame, so it must not be able to do more than they can.
  frame.setAttribute('sandbox', 'allow-scripts allow-same-origin');
  const loaded = new Promise((resolve) => frame.addEventListener('load', resolve, { once: true }));
  document.body.append(frame);
  try {
    await loaded;
    const bridge = frame.contentWindow!;
    await request(bridge, { type: 'hello' }, { timeoutMs: HELLO_TIMEOUT_MS });
    return bridge;
  } catch (error) {
    frame.remove();
    throw error;
  }
}

function connect(): Promise<Window> {
  connection ??= openBridge().catch((error: unknown) => {
    connection = null; // Allows trying again.
    throw error;
  });
  return connection;
}

type ProgressListener = (fraction: number) => void;

/** Websites being prepared, so asking again joins in instead of sending everything twice. */
const inProgress = new Map<string, { done: Promise<void>; listeners: ProgressListener[] }>();

/** Makes sure the preview host can serve a project, sending its files if needed. */
export function prepareSite(project: UploadProject, onProgress: ProgressListener): Promise<void> {
  const running = inProgress.get(project.contentId);
  if (running) {
    running.listeners.push(onProgress);
    return running.done;
  }
  const listeners = [onProgress];
  const done = sendSite(project, (fraction) => {
    for (const listener of listeners) listener(fraction);
  }).finally(() => inProgress.delete(project.contentId));
  inProgress.set(project.contentId, { done, listeners });
  return done;
}

async function sendSite(
  { id, contentId }: UploadProject,
  onProgress: ProgressListener,
): Promise<void> {
  const bridge = await connect();
  const stored = await request(
    bridge,
    { type: 'prepare', contentId },
    { timeoutMs: PREPARE_TIMEOUT_MS },
  );
  if (stored) return;
  const files = (await projectRepository.listFiles(id)).map(({ path, blob, mime }) => ({
    path,
    blob,
    mime,
  }));
  await request(bridge, { type: 'store', contentId, files }, { onProgress });
}

/** Deletes the preview host's copies of websites that no longer exist. */
export async function pruneSites(keep: string[]): Promise<void> {
  await request(await connect(), { type: 'prune', keep }, { timeoutMs: PREPARE_TIMEOUT_MS });
}
