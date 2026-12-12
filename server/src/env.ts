import type { D1Database, R2Bucket } from '@cloudflare/workers-types';

/** What the server needs from wherever it runs: Cloudflare, or this computer. */
export interface ServerEnv {
  db: D1Database;
  files: R2Bucket;
  /** Empty when it hasn't been set, which switches the admin panel off. */
  adminPassphrase: string;
  /** Origin of the simulator app, with the admin panel and the client page. */
  appOrigin: string;
  /** Origin that shows websites. Never the same as the app's. */
  previewOrigin: string;
}
