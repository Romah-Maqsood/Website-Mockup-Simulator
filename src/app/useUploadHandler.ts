import { useCallback } from 'react';
import type { DropResult } from '../features/ingest/classifyDrop';
import { useIngestStore } from '../features/ingest/ingestStore';
import { usePreviewStore } from '../features/preview/previewStore';
import { toast } from '../ui/toastStore';
import { useLayoutStore } from './layoutStore';

const REFUSED_TITLE = 'This can’t be previewed';

/**
 * Handles everything the user adds, whether dropped or picked: reads and checks
 * the files, then opens the website. If that fails, whatever was open stays open.
 */
export function useUploadHandler() {
  const closeNewProject = useLayoutStore((state) => state.closeNewProject);

  return useCallback(
    async (result: DropResult) => {
      if (!result.ok) {
        toast.error(REFUSED_TITLE, result.reason);
        return;
      }
      closeNewProject();
      const outcome = await useIngestStore.getState().start(result.upload);
      if (outcome.status === 'ready') usePreviewStore.getState().close();
      if (outcome.status === 'failed') toast.error(REFUSED_TITLE, outcome.reason);
    },
    [closeNewProject],
  );
}
