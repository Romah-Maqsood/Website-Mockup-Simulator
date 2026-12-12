import { DeleteProjectDialog } from '../features/projects/DeleteProjectDialog';
import { useProjectStore } from '../features/projects/projectStore';
import { RenameProjectDialog } from '../features/projects/RenameProjectDialog';
import { useLayoutStore, type OpenDialog } from './layoutStore';
import { NewProjectDialog } from './NewProjectDialog';
import { ReplaceFilesDialog } from './ReplaceFilesDialog';

/** All project dialogs. Each stays mounted so it can return focus when it closes. */
export function ProjectDialogs() {
  const dialog = useLayoutStore((state) => state.dialog);
  const close = useLayoutStore((state) => state.closeDialog);
  const projects = useProjectStore((state) => state.projects);

  const projectFor = (type: OpenDialog['type']) =>
    dialog && dialog.type !== 'new' && dialog.type === type
      ? (projects.find((project) => project.id === dialog.projectId) ?? null)
      : null;

  return (
    <>
      <NewProjectDialog />
      <ReplaceFilesDialog project={projectFor('replace')} onClose={close} />
      <RenameProjectDialog project={projectFor('rename')} onClose={close} />
      <DeleteProjectDialog project={projectFor('delete')} onClose={close} />
    </>
  );
}
