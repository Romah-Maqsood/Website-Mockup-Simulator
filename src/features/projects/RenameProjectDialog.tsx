import { useId, useState, type FormEvent } from 'react';
import type { Project } from '../../storage/types';
import { Button } from '../../ui/Button';
import { Dialog } from '../../ui/Dialog';
import { Input } from '../../ui/Input';
import { useProjectStore } from './projectStore';
import { runProjectAction } from './runProjectAction';
import { MAX_NAME_LENGTH } from './uniqueName';
import styles from './RenameProjectDialog.module.css';

interface RenameProjectDialogProps {
  /** The project concerned, or null while the dialog is closed. */
  project: Project | null;
  onClose: () => void;
}

export function RenameProjectDialog({ project, onClose }: RenameProjectDialogProps) {
  const formId = useId();
  return (
    <Dialog
      open={project !== null}
      onClose={onClose}
      title="Rename project"
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="primary" type="submit" form={formId}>
            Rename
          </Button>
        </>
      }
    >
      {project && <RenameForm key={project.id} id={formId} project={project} onDone={onClose} />}
    </Dialog>
  );
}

/** Makes the dialog focus this field first when it opens (React doesn't set the attribute). */
function focusOnOpen(input: HTMLInputElement | null) {
  input?.setAttribute('autofocus', '');
}

interface RenameFormProps {
  id: string;
  project: Project;
  onDone: () => void;
}

function RenameForm({ id, project, onDone }: RenameFormProps) {
  const rename = useProjectStore((state) => state.rename);
  const [name, setName] = useState(project.name);
  const [isEmpty, setIsEmpty] = useState(false);
  const errorId = useId();

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = name.trim();
    if (trimmed === '') {
      setIsEmpty(true);
      return;
    }
    if (trimmed === project.name || (await runProjectAction(rename(project.id, trimmed)))) {
      onDone();
    }
  }

  return (
    <form id={id} className={styles.form} onSubmit={handleSubmit} noValidate>
      <Input
        ref={focusOnOpen}
        aria-label="Project name"
        aria-invalid={isEmpty || undefined}
        aria-describedby={isEmpty ? errorId : undefined}
        maxLength={MAX_NAME_LENGTH}
        value={name}
        onFocus={(event) => event.target.select()}
        onChange={(event) => {
          setName(event.target.value);
          setIsEmpty(false);
        }}
        autoComplete="off"
      />
      {isEmpty && (
        <p id={errorId} className={styles.error} role="alert">
          Enter a name for the project.
        </p>
      )}
    </form>
  );
}
