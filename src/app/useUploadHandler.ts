import { useCallback } from 'react';
import type { DropResult } from '../features/ingest/classifyDrop';
import { useIngestStore } from '../features/ingest/ingestStore';
import { useProjectStore } from '../features/projects/projectStore';
import { toast } from '../ui/toastStore';
import { useLayoutStore } from './layoutStore';

const REFUSED_TITLE = 'This can’t be previewed';

/**
 * Handles everything the user adds, whether dropped or picked: reads and checks
 * the files, then saves them as a new project. While the "Replace files" dialog
 * is open, they replace that project's files instead.
 */
export function useUploadHandler() {
  return useCallback(async (result: DropResult) => {
    if (!result.ok) {
      toast.error(REFUSED_TITLE, result.reason);
      return;
    }
    const { dialog, closeDialog } = useLayoutStore.getState();
    const { addUpload, replaceFiles } = useProjectStore.getState();
    closeDialog();

    const replacing = dialog?.type === 'replace' ? dialog.projectId : null;
    const outcome = await useIngestStore
      .getState()
      .start(result.upload, (site, signal) =>
        replacing === null ? addUpload(site, signal) : replaceFiles(replacing, site, signal),
      );
    if (outcome.status === 'failed') toast.error(REFUSED_TITLE, outcome.reason);
    if (outcome.status === 'saved' && replacing !== null) toast.success('Files replaced');
  }, []);
}
