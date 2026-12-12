import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { ProjectFile } from '../features/ingest/types';
import type { Project } from './types';

export interface StoredFile extends ProjectFile {
  projectId: string;
}

interface Schema extends DBSchema {
  projects: { key: string; value: Project };
  /** Kept apart from projects, so listing projects never loads their files. */
  files: { key: [projectId: string, path: string]; value: StoredFile };
}

export type Database = IDBPDatabase<Schema>;

const NAME = 'website-mockup-simulator';
const VERSION = 1;

let connection: Promise<Database> | null = null;

export function openDatabase(): Promise<Database> {
  connection ??= openDB<Schema>(NAME, VERSION, {
    upgrade(db) {
      db.createObjectStore('projects', { keyPath: 'id' });
      db.createObjectStore('files', { keyPath: ['projectId', 'path'] });
    },
    // A newer version of the app is open in another tab: let it upgrade.
    blocking(_current, _blocked, event) {
      (event.target as IDBDatabase).close();
      connection = null;
    },
    terminated() {
      connection = null;
    },
  }).catch((error: unknown) => {
    connection = null; // Allows trying again.
    throw error;
  });
  return connection;
}
