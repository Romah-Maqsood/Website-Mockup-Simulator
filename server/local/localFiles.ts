import { createHash, randomUUID } from 'node:crypto';
import { createReadStream, createWriteStream } from 'node:fs';
import { mkdir, readdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import type { R2Bucket } from '@cloudflare/workers-types';

// Stands in for Cloudflare R2 (file storage) on this computer. Only the parts
// we use exist here. Keys look like "project/content/path". The path is hashed,
// because Windows doesn't allow every name and ignores capitals.

interface StoredFile {
  key: string;
  size: number;
  httpMetadata: { contentType?: string };
}

const ignoreMissing = (error: unknown) => {
  if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
  return null;
};

export function openLocalFiles(root: string): R2Bucket {
  const locate = (key: string) => {
    const [projectId, contentId] = key.split('/') as [string, string];
    const folder = join(root, projectId, contentId);
    const name = createHash('sha256').update(key).digest('hex');
    return { folder, data: join(folder, name), info: join(folder, `${name}.json`) };
  };
  const head = async (key: string): Promise<StoredFile | null> => {
    const text = await readFile(locate(key).info, 'utf8').catch(ignoreMissing);
    return text === null ? null : (JSON.parse(text) as StoredFile);
  };

  const bucket = {
    head,

    async get(key: string, options: { range?: { offset: number; length: number } } = {}) {
      const file = await head(key);
      if (!file) return null;
      const { range } = options;
      const stream = createReadStream(
        locate(key).data,
        range && { start: range.offset, end: range.offset + range.length - 1 },
      );
      return { ...file, body: Readable.toWeb(stream) };
    },

    async put(
      key: string,
      value: ReadableStream | string,
      options: { httpMetadata?: StoredFile['httpMetadata'] } = {},
    ) {
      const { folder, data, info } = locate(key);
      await mkdir(folder, { recursive: true });
      // Written elsewhere first, so an interrupted upload leaves nothing behind.
      const temporary = join(folder, `${randomUUID()}.tmp`);
      try {
        const source =
          typeof value === 'string'
            ? Readable.from([Buffer.from(value)])
            : Readable.fromWeb(value as Parameters<typeof Readable.fromWeb>[0]);
        const target = createWriteStream(temporary);
        await pipeline(source, target);
        await rename(temporary, data);
        const size = target.bytesWritten;
        const file: StoredFile = { key, size, httpMetadata: options.httpMetadata ?? {} };
        await writeFile(info, JSON.stringify(file));
        return file;
      } catch (error) {
        await rm(temporary, { force: true });
        throw error;
      }
    },

    /** Expects a prefix that starts with a whole project id, "project/". */
    async list({ prefix }: { prefix: string }) {
      const folder = join(root, prefix.split('/')[0]!);
      const names = (await readdir(folder, { recursive: true }).catch(ignoreMissing)) ?? [];
      const objects: StoredFile[] = [];
      for (const name of names.filter((name) => name.endsWith('.json'))) {
        const file = JSON.parse(await readFile(join(folder, name), 'utf8')) as StoredFile;
        if (file.key.startsWith(prefix)) objects.push(file);
      }
      return { objects, truncated: false };
    },

    async delete(keys: string | string[]) {
      for (const key of [keys].flat()) {
        const { data, info } = locate(key);
        await rm(info, { force: true });
        await rm(data, { force: true });
      }
    },
  };
  return bucket as unknown as R2Bucket;
}
