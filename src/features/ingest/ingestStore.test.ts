import { beforeEach, describe, expect, it, vi } from 'vitest';
import { UserError } from '../../errors';
import type { IncomingUpload } from './classifyDrop';
import { useIngestStore } from './ingestStore';
import type { IngestedSite, IngestOptions, ReadResult } from './types';
import { readZipInWorker } from './zipWorkerClient';

vi.mock('./zipWorkerClient', () => ({ readZipInWorker: vi.fn() }));

const zip = (name: string): IncomingUpload => ({
  kind: 'zip',
  name,
  files: [new File(['x'], `${name}.zip`)],
  totalBytes: 1,
});

const result = (...paths: string[]): ReadResult => ({
  files: paths.map((path) => ({ path, blob: new Blob(), size: 0, mime: '' })),
  warnings: [],
});

/** Makes each ZIP finish only when the test says so. */
function holdZips() {
  const held: Array<{ finish: (value: ReadResult) => void; options: IngestOptions }> = [];
  vi.mocked(readZipInWorker).mockImplementation(
    (_, options = {}) => new Promise((finish) => held.push({ finish, options })),
  );
  return held;
}

describe('ingestStore', () => {
  const save = vi.fn<(site: IngestedSite, signal: AbortSignal) => Promise<void>>();
  const start = (name: string) => useIngestStore.getState().start(zip(name), save);
  const savedNames = () => save.mock.calls.map(([site]) => site.name);

  beforeEach(() => {
    useIngestStore.getState().cancel();
    save.mockReset().mockResolvedValue();
  });

  it('shows progress, then saves the website', async () => {
    const held = holdZips();
    const done = start('one');
    held[0]!.options.onProgress!({ step: 'extracting', fraction: 0.5 });
    expect(useIngestStore.getState().job).toEqual({
      name: 'one',
      progress: { step: 'extracting', fraction: 0.5 },
    });
    held[0]!.finish(result('index.html'));
    expect(await done).toEqual({ status: 'saved' });
    expect(savedNames()).toEqual(['one']);
    expect(useIngestStore.getState().job).toBeNull();
  });

  it('saves nothing when cancelled while reading', async () => {
    const held = holdZips();
    const done = start('one');
    useIngestStore.getState().cancel();
    expect(held[0]!.options.signal!.aborted).toBe(true);
    held[0]!.finish(result('index.html'));
    expect(await done).toEqual({ status: 'cancelled' });
    expect(save).not.toHaveBeenCalled();
  });

  it('tells the save in progress to stop when cancelled', async () => {
    const held = holdZips();
    save.mockImplementation(
      (_, signal) =>
        new Promise((_resolve, reject) =>
          signal.addEventListener('abort', () => reject(signal.reason)),
        ),
    );
    const done = start('one');
    held[0]!.finish(result('index.html'));
    await vi.waitFor(() => expect(useIngestStore.getState().job?.progress.step).toBe('saving'));
    useIngestStore.getState().cancel();
    expect(await done).toEqual({ status: 'cancelled' });
  });

  it('lets a new upload replace one in progress, ignoring the late result', async () => {
    const held = holdZips();
    const first = start('one');
    const second = start('two');
    expect(held[0]!.options.signal!.aborted).toBe(true);
    held[1]!.finish(result('index.html'));
    expect(await second).toEqual({ status: 'saved' });
    held[0]!.finish(result('index.html'));
    expect(await first).toEqual({ status: 'cancelled' });
    expect(savedNames()).toEqual(['two']);
  });

  it('passes on messages meant for the user, and a plain one for anything else', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const held = holdZips();
    save.mockRejectedValueOnce(new UserError('Disk full'));
    const first = start('one');
    held[0]!.finish(result('index.html'));
    expect(await first).toEqual({ status: 'failed', reason: 'Disk full' });

    vi.mocked(readZipInWorker).mockRejectedValue(new Error('NotReadableError'));
    expect(await start('two')).toEqual({
      status: 'failed',
      reason: expect.stringMatching(/couldn’t be read/),
    });
    log.mockRestore();
  });
});
