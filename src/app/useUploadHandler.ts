import { useCallback } from 'react';
import { describeUpload, type DropResult } from '../features/ingest/classifyDrop';
import { toast } from '../ui/toastStore';
import { useLayoutStore } from './layoutStore';

/**
 * Handles everything the user adds, whether dropped or picked.
 * Phase 1 only confirms what was received; later phases extract, store and
 * immediately render the website.
 */
export function useUploadHandler() {
  const closeNewProject = useLayoutStore((state) => state.closeNewProject);

  return useCallback(
    (result: DropResult) => {
      if (!result.ok) {
        toast.error('This can’t be previewed', result.reason);
        return;
      }
      closeNewProject();
      toast.success(
        `Received “${result.upload.name}”`,
        `${describeUpload(result.upload)}. Rendering uploaded websites arrives in an upcoming update.`,
      );
    },
    [closeNewProject],
  );
}
