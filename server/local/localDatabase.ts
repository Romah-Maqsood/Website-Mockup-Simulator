import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import type { D1Database } from '@cloudflare/workers-types';

// Stands in for Cloudflare D1 on this computer, using the SQLite built into
// Node (D1 is SQLite too). Cloudflare's own local runtime isn't used, because
// Windows Smart App Control blocks it. Only the parts of D1 we use exist here.

const MIGRATIONS = resolve(import.meta.dirname, '../migrations');

class LocalStatement {
  private readonly database: DatabaseSync;
  private readonly sql: string;
  private readonly values: SQLInputValue[];

  constructor(database: DatabaseSync, sql: string, values: SQLInputValue[] = []) {
    this.database = database;
    this.sql = sql;
    this.values = values;
  }

  bind(...values: SQLInputValue[]) {
    return new LocalStatement(this.database, this.sql, values);
  }

  execute() {
    const statement = this.database.prepare(this.sql);
    if (statement.columns().length > 0) {
      return { success: true, results: statement.all(...this.values), meta: { changes: 0 } };
    }
    const { changes } = statement.run(...this.values);
    return { success: true, results: [], meta: { changes: Number(changes) } };
  }

  async run() {
    return this.execute();
  }

  async all() {
    return this.execute();
  }

  async first() {
    return this.execute().results[0] ?? null;
  }
}

/** Opens a database with all migrations applied. ":memory:" gives an empty, temporary one. */
export function openLocalDatabase(path: string): { db: D1Database; close: () => void } {
  // The app and the preview host each open the file, so they may have to wait for each other.
  const database = new DatabaseSync(path, { timeout: 5000 });
  database.exec('PRAGMA journal_mode = WAL');

  const inTransaction = <T>(work: () => T): T => {
    database.exec('BEGIN IMMEDIATE');
    try {
      const result = work();
      database.exec('COMMIT');
      return result;
    } catch (error) {
      database.exec('ROLLBACK');
      throw error;
    }
  };

  // SQLite keeps a number for our use: how many migrations have been applied.
  inTransaction(() => {
    const { user_version: applied } = database.prepare('PRAGMA user_version').get() as {
      user_version: number;
    };
    const files = readdirSync(MIGRATIONS).sort();
    for (const file of files.slice(applied)) {
      database.exec(readFileSync(resolve(MIGRATIONS, file), 'utf8'));
    }
    database.exec(`PRAGMA user_version = ${files.length}`);
  });

  const db = {
    prepare: (sql: string) => new LocalStatement(database, sql),
    // Like D1, a batch is one transaction.
    batch: async (statements: LocalStatement[]) =>
      inTransaction(() => statements.map((statement) => statement.execute())),
  };
  return { db: db as unknown as D1Database, close: () => database.close() };
}
