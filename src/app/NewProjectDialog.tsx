import { DropZone } from '../features/ingest/DropZone';
import { Button } from '../ui/Button';
import { Dialog } from '../ui/Dialog';
import { useLayoutStore } from './layoutStore';
import { useUploadHandler } from './useUploadHandler';

export function NewProjectDialog() {
  const open = useLayoutStore((state) => state.newProjectOpen);
  const close = useLayoutStore((state) => state.closeNewProject);
  const handleUpload = useUploadHandler();

  return (
    <Dialog
      open={open}
      onClose={close}
      title="New project"
      description="Add a website to preview. It opens as soon as it’s added."
      footer={<Button onClick={close}>Cancel</Button>}
    >
      <DropZone onFiles={handleUpload} compact />
    </Dialog>
  );
}
