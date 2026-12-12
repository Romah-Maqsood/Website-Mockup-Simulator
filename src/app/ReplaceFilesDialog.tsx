import { DropZone } from '../features/ingest/DropZone';
import type { Project } from '../storage/types';
import { Button } from '../ui/Button';
import { Dialog } from '../ui/Dialog';
import { useUploadHandler } from './useUploadHandler';

interface ReplaceFilesDialogProps {
  /** The project concerned, or null while the dialog is closed. */
  project: Project | null;
  onClose: () => void;
}

export function ReplaceFilesDialog({ project, onClose }: ReplaceFilesDialogProps) {
  const handleUpload = useUploadHandler();
  return (
    <Dialog
      open={project !== null}
      onClose={onClose}
      title="Replace files"
      description={
        project ? `The new files take the place of everything in “${project.name}”.` : undefined
      }
      footer={<Button onClick={onClose}>Cancel</Button>}
    >
      <DropZone onFiles={handleUpload} compact />
    </Dialog>
  );
}
