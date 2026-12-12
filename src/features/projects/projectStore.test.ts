import { beforeEach, describe, expect, it, vi } from 'vitest';
import { projectRepository } from '../../storage/projectRepository';
import type { IngestedSite } from '../ingest/types';
import { useProjectStore } from './projectStore';

const site: IngestedSite = {
  name: 'Shop',
  files: [],
  totalBytes: 0,
  entryPath: 'index.html',
  entryCandidates: ['index.html'],
  warnings: [],
};

describe('projectStore', () => {
  beforeEach(async () => {
    vi.restoreAllMocks();
    for (const { id } of await projectRepository.list()) await projectRepository.remove(id);
    await useProjectStore.getState().load();
  });

  it('opens a new upload', async () => {
    await useProjectStore.getState().addUpload(site);
    const { projects, activeId } = useProjectStore.getState();
    expect(projects.map((project) => project.id)).toEqual([activeId]);
  });

  it('removes a project that was cancelled just as its save finished', async () => {
    const controller = new AbortController();
    const original = projectRepository.addUpload;
    vi.spyOn(projectRepository, 'addUpload').mockImplementation(async (name, content) => {
      const project = await original(name, content);
      controller.abort();
      return project;
    });
    await expect(useProjectStore.getState().addUpload(site, controller.signal)).rejects.toThrow(
      /abort/i,
    );
    expect(await projectRepository.list()).toEqual([]);
  });
});
