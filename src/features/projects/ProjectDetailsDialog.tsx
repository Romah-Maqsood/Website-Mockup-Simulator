import { useId } from 'react';
import { TriangleAlert } from 'lucide-react';
import { formatBytes } from '../../../shared/limits';
import { Button } from '../../ui/Button';
import { Dialog } from '../../ui/Dialog';
import { Select } from '../../ui/Select';
import type { Project, UploadProject } from '../../storage/types';
import { startPageOf } from '../preview/previewStore';
import { describeProject } from './describeProject';
import { useProjectStore } from './projectStore';
import { runProjectAction } from './runProjectAction';
import { useProjectFiles } from './useProjectFiles';
import styles from './ProjectDetailsDialog.module.css';

const MAX_LISTED_FILES = 200;
const MAX_LISTED_PATHS = 3;

function shortList(paths: string[]): string {
  const shown = paths.slice(0, MAX_LISTED_PATHS).join(', ');
  const hidden = paths.length - MAX_LISTED_PATHS;
  return hidden > 0 ? `${shown} and ${hidden.toLocaleString('en')} more` : shown;
}

interface ProjectDetailsDialogProps {
  /** The project concerned, or null while the dialog is closed. */
  project: Project | null;
  onClose: () => void;
}

/** An uploaded website's start page and files, and anything worth knowing about them. */
export function ProjectDetailsDialog({ project, onClose }: ProjectDetailsDialogProps) {
  return (
    <Dialog
      open={project !== null}
      onClose={onClose}
      title="Start page and files"
      description={project ? `${project.name} · ${describeProject(project)}` : undefined}
      footer={
        <Button variant="primary" onClick={onClose}>
          Done
        </Button>
      }
    >
      {project?.kind === 'upload' && <Details project={project} />}
    </Dialog>
  );
}

function Details({ project }: { project: UploadProject }) {
  const files = useProjectFiles(project);
  const setEntry = useProjectStore((state) => state.setEntry);
  const entryId = useId();
  const filesId = useId();
  const { pages, warnings } = project;
  const hiddenFiles = project.fileCount - MAX_LISTED_FILES;

  return (
    <div className={styles.details}>
      <div className={styles.entry}>
        {pages.length > 1 ? (
          <>
            <label htmlFor={entryId} className={styles.label}>
              Start page
            </label>
            <Select
              id={entryId}
              className={styles.select}
              options={pages.map((path) => ({ value: path, label: path }))}
              value={startPageOf(project)}
              onChange={(event) => void runProjectAction(setEntry(project.id, event.target.value))}
            />
          </>
        ) : (
          <>
            <span className={styles.label}>Start page</span>
            <span className={styles.path}>{startPageOf(project)}</span>
          </>
        )}
      </div>

      {warnings.length > 0 && (
        <ul className={styles.warnings} aria-label="Warnings">
          {warnings.map((warning) => (
            <li key={warning.message} className={styles.warning}>
              <TriangleAlert size={15} aria-hidden="true" />
              <div className={styles.warningText}>
                <p>{warning.message}</p>
                <p className={styles.warningPaths}>{shortList(warning.paths)}</p>
              </div>
            </li>
          ))}
        </ul>
      )}

      <div>
        <h3 id={filesId} className={styles.label}>
          Files
        </h3>
        {/* Focusable, so the list can be scrolled with the keyboard. */}
        <div className={styles.files} role="region" aria-labelledby={filesId} tabIndex={0}>
          {files === null && <p className={styles.file}>Loading…</p>}
          {files === 'failed' && (
            <p className={styles.file}>The files couldn’t be read from the browser’s storage.</p>
          )}
          {Array.isArray(files) && (
            <ul>
              {files.slice(0, MAX_LISTED_FILES).map((file) => (
                <li key={file.path} className={styles.file}>
                  <span className={styles.path}>{file.path}</span>
                  <span className={styles.size}>{formatBytes(file.size)}</span>
                </li>
              ))}
              {hiddenFiles > 0 && (
                <li className={styles.file}>
                  <span className={styles.size}>and {hiddenFiles.toLocaleString('en')} more</span>
                </li>
              )}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
