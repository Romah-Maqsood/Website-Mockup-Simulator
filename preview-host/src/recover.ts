// Runs on the 404 page. An address under /p/ only gets here when the Service
// Worker isn't running, for example after a forced reload (Ctrl+Shift+R) or when
// a website unregistered it. Start it again and retry.
import { parseSitePath } from '../../shared/sitePath';
import { registerWorker } from './registerWorker';

const RETRY_KEY = 'preview-host-retry';
/** A second failure this soon means retrying doesn't help. */
const RETRY_WINDOW_MS = 10_000;

async function recover() {
  const lastRetry = Number(sessionStorage.getItem(RETRY_KEY) ?? 0);
  if (!parseSitePath(location.pathname) || Date.now() - lastRetry < RETRY_WINDOW_MS) return;
  sessionStorage.setItem(RETRY_KEY, String(Date.now()));
  await registerWorker();
  location.reload();
}

recover().catch(console.error);
