import { beforeEach, describe, expect, it, vi } from 'vitest';
import { UserError } from '../../errors';
import type { UploadProject } from '../../storage/types';
import { prepareSite } from './previewBridge';
import { sourceOf, usePreviewStore } from './previewStore';

vi.mock('./previewBridge', () => ({ prepareSite: vi.fn(), pruneSites: vi.fn() }));

const project = (contentId: string, changes: Partial<UploadProject> = {}): UploadProject => ({
  kind: 'upload',
  id: contentId,
  contentId,
  name: 'Shop',
  createdAt: 0,
  updatedAt: 0,
  entryPath: null,
  pages: ['a b.html', 'c.html'],
  fileCount: 2,
  totalBytes: 0,
  warnings: [],
  ...changes,
});

describe('sourceOf', () => {
  it('opens the chosen page, or the likeliest one', () => {
    expect(sourceOf(project('x'))).toMatchObject({
      url: 'http://localhost:5174/p/x/a%20b.html',
      address: 'Shop/a b.html',
    });
    expect(sourceOf(project('x', { entryPath: 'c.html' })).url).toMatch(/\/c\.html$/);
  });
});

describe('prepare', () => {
  beforeEach(() => usePreviewStore.setState({ site: null }));

  it('reports progress, then readiness', async () => {
    vi.mocked(prepareSite).mockImplementationOnce(async (_, onProgress) => {
      onProgress(0.5);
      expect(usePreviewStore.getState().site).toMatchObject({ step: 'preparing', fraction: 0.5 });
    });
    await usePreviewStore.getState().prepare(project('x'));
    expect(usePreviewStore.getState().site).toEqual({ contentId: 'x', step: 'ready' });
  });

  it('ignores a website that was left before it was ready', async () => {
    let finishFirst = () => {};
    vi.mocked(prepareSite)
      .mockImplementationOnce(() => new Promise((resolve) => (finishFirst = resolve)))
      .mockResolvedValueOnce();
    const first = usePreviewStore.getState().prepare(project('one'));
    await usePreviewStore.getState().prepare(project('two'));
    finishFirst();
    await first;
    expect(usePreviewStore.getState().site).toEqual({ contentId: 'two', step: 'ready' });
  });

  it('explains failures', async () => {
    vi.mocked(prepareSite).mockRejectedValueOnce(new UserError('Not running'));
    await usePreviewStore.getState().prepare(project('x'));
    expect(usePreviewStore.getState().site).toMatchObject({
      step: 'failed',
      reason: 'Not running',
    });
  });
});
