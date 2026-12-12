import { useEffect, useState } from 'react';
import { projectRepository } from '../../storage/projectRepository';
import type { UploadProject } from '../../storage/types';
import type { ProjectFile } from '../ingest/types';

type Files = ProjectFile[] | 'failed';

/** Loads a project's files. Null while loading. */
export function useProjectFiles({ id, contentId }: UploadProject): Files | null {
  const [loaded, setLoaded] = useState<{ contentId: string; files: Files } | null>(null);

  useEffect(() => {
    let outdated = false;
    const show = (files: Files) => {
      if (!outdated) setLoaded({ contentId, files });
    };
    projectRepository.listFiles(id).then(show, (error: unknown) => {
      console.error(error);
      show('failed');
    });
    return () => {
      outdated = true;
    };
  }, [id, contentId]);

  return loaded?.contentId === contentId ? loaded.files : null;
}
