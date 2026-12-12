import { useCallback } from 'react';
import type { DropResult } from '../features/ingest/classifyDrop';
import { useIngestStore } from '../features/ingest/ingestStore';
import { startPageOf } from '../features/preview/previewStore';
import { useProjectStore } from '../features/projects/projectStore';
import { openLinkForm } from '../linkFormPage';
import { toast } from '../ui/toastStore';
import { useLayoutStore } from './layoutStore';

const REFUSED_TITLE = 'This can’t be previewed';

/**
 * Handles everything the user adds, whether dropped or picked: reads and checks
 * the files, then saves them as a new project. While the "Replace files" dialog
 * is open, they replace that project's files instead. If asked for in the "New
 * project" dialog, the link form opens afterwards.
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
    const createLink = dialog?.type === 'new' && dialog.createLink === true;

    const replacing = dialog?.type === 'replace' ? dialog.projectId : null;
    const outcome = await useIngestStore
      .getState()
      .start(result.upload, (site, signal) =>
        replacing === null ? addUpload(site, signal) : replaceFiles(replacing, site, signal),
      );
    if (outcome.status === 'failed') toast.error(REFUSED_TITLE, outcome.reason);
    if (outcome.status !== 'saved') return;
    if (replacing !== null) toast.success('Files replaced');

    const { projects, activeId } = useProjectStore.getState();
    const project = projects.find(({ id }) => id === activeId);
    if (project?.kind !== 'upload') return;
    const where = 'See “Start page and files” in the project’s menu.';
    if (project.entryPath === null) {
      toast.info(
        `Opened ${startPageOf(project)}`,
        createLink
          ? 'It wasn’t clear which page comes first. Check that it’s the right one, then choose “Create client link” in the project’s menu.'
          : `It wasn’t clear which page comes first. ${where}`,
      );
    } else if (createLink) {
      openLinkForm(project.id);
    } else if (project.warnings.length > 0) {
      toast.info('Some files need a look', where);
    }
  }, []);
}
