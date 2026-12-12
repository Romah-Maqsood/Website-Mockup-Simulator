import { useState } from 'react';
import type { Project } from '../../storage/types';
import { Button } from '../../ui/Button';
import { Dialog } from '../../ui/Dialog';
import { useProjectStore } from './projectStore';
import { runProjectAction } from './runProjectAction';

interface DeleteProjectDialogProps {
  /** The project concerned, or null while the dialog is closed. */
  project: Project | null;
  onClose: () => void;
}

export function DeleteProjectDialog({ project, onClose }: DeleteProjectDialogProps) {
  const remove = useProjectStore((state) => state.remove);
  const [deleting, setDeleting] = useState(false);

  async function handleDelete() {
    if (!project) return;
    setDeleting(true);
    await runProjectAction(remove(project.id));
    setDeleting(false);
    onClose();
  }

  return (
    <Dialog
      open={project !== null}
      onClose={onClose}
      title="Delete project"
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="danger" loading={deleting} onClick={handleDelete}>
            Delete
          </Button>
        </>
      }
    >
      {project && (
        <p>
          Delete <strong>{project.name}</strong>?{' '}
          {project.kind === 'upload' &&
            'Its files are removed from the simulator. The originals on your computer aren’t touched. '}
          This can’t be undone.
        </p>
      )}
    </Dialog>
  );
}
