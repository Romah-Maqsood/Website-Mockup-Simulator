import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { IncomingUpload } from './classifyDrop';
import { useIngestStore } from './ingestStore';
import type { IngestOptions, ReadResult } from './types';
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
  beforeEach(() => useIngestStore.getState().clear());

  it('shows progress, then the website', async () => {
    const held = holdZips();
    const done = useIngestStore.getState().start(zip('one'));
    held[0]!.options.onProgress!({ step: 'extracting', fraction: 0.5 });
    expect(useIngestStore.getState().job).toEqual({
      name: 'one',
      progress: { step: 'extracting', fraction: 0.5 },
    });
    held[0]!.finish(result('index.html'));
    expect(await done).toEqual({ status: 'ready' });
    expect(useIngestStore.getState()).toMatchObject({ job: null, site: { name: 'one' } });
  });

  it('cancels, keeping the website that was open', async () => {
    const held = holdZips();
    const first = useIngestStore.getState().start(zip('one'));
    held[0]!.finish(result('index.html'));
    await first;

    const second = useIngestStore.getState().start(zip('two'));
    useIngestStore.getState().cancel();
    expect(held[1]!.options.signal!.aborted).toBe(true);
    held[1]!.finish(result('index.html'));
    expect(await second).toEqual({ status: 'cancelled' });
    expect(useIngestStore.getState()).toMatchObject({ job: null, site: { name: 'one' } });
  });

  it('lets a new upload replace one in progress, ignoring the late result', async () => {
    const held = holdZips();
    const first = useIngestStore.getState().start(zip('one'));
    const second = useIngestStore.getState().start(zip('two'));
    expect(held[0]!.options.signal!.aborted).toBe(true);
    held[1]!.finish(result('index.html'));
    expect(await second).toEqual({ status: 'ready' });
    held[0]!.finish(result('index.html'));
    expect(await first).toEqual({ status: 'cancelled' });
    expect(useIngestStore.getState().site!.name).toBe('two');
  });

  it('gives a plain message for unexpected failures', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.mocked(readZipInWorker).mockRejectedValue(new Error('NotReadableError'));
    const outcome = await useIngestStore.getState().start(zip('one'));
    expect(outcome).toEqual({
      status: 'failed',
      reason: expect.stringMatching(/couldn’t be read/),
    });
    log.mockRestore();
  });

  it('only accepts real pages as the start page', async () => {
    const held = holdZips();
    const done = useIngestStore.getState().start(zip('one'));
    held[0]!.finish(result('a.html', 'b.html'));
    await done;
    useIngestStore.getState().setEntry('nope.html');
    expect(useIngestStore.getState().site!.entryPath).toBeNull();
    useIngestStore.getState().setEntry('b.html');
    expect(useIngestStore.getState().site!.entryPath).toBe('b.html');
  });
});
