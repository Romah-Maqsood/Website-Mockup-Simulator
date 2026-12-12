import type { IncomingUpload } from './classifyDrop';
import { finalizeSite } from './finalizeSite';
import { readDirectory, readFileList } from './readFolder';
import type { IngestedSite, IngestOptions, ReadResult } from './types';
import { readZipInWorker } from './zipWorkerClient';

async function read(upload: IncomingUpload, options: IngestOptions): Promise<ReadResult> {
  if (upload.directoryEntry) return readDirectory(upload.directoryEntry, options);
  if (upload.kind === 'zip') return readZipInWorker(upload.files[0]!, options);
  return readFileList(upload.files);
}

/** Turns an upload into a clean, validated website. Throws IngestError if it's refused. */
export async function ingestUpload(
  upload: IncomingUpload,
  options: IngestOptions = {},
): Promise<IngestedSite> {
  const result = await read(upload, options);
  options.signal?.throwIfAborted();
  return finalizeSite(upload.name, result);
}
