import { useId } from 'react';
import { CircleCheck, TriangleAlert } from 'lucide-react';
import { formatBytes } from '../../../shared/limits';
import { Select } from '../../ui/Select';
import type { UploadProject } from '../../storage/types';
import { describeProject } from './describeProject';
import { useProjectStore } from './projectStore';
import { runProjectAction } from './runProjectAction';
import { useProjectFiles } from './useProjectFiles';
import styles from './SiteSummary.module.css';

const MAX_LISTED_FILES = 200;
const MAX_LISTED_PATHS = 3;

function shortList(paths: string[]): string {
  const shown = paths.slice(0, MAX_LISTED_PATHS).join(', ');
  const hidden = paths.length - MAX_LISTED_PATHS;
  return hidden > 0 ? `${shown} and ${hidden.toLocaleString('en')} more` : shown;
}

/** An uploaded project: its files, start page and anything worth knowing. */
export function SiteSummary({ project }: { project: UploadProject }) {
  const files = useProjectFiles(project);
  const setEntry = useProjectStore((state) => state.setEntry);
  const titleId = useId();
  const entryId = useId();
  const filesId = useId();
  const { entryPath, pages, warnings } = project;
  const hiddenFiles = project.fileCount - MAX_LISTED_FILES;

  const pageOptions = pages.map((path) => ({ value: path, label: path }));
  if (entryPath === null) pageOptions.unshift({ value: '', label: 'Choose a page…' });

  return (
    <article className={styles.summary} aria-labelledby={titleId}>
      <header className={styles.header}>
        <CircleCheck className={styles.headerIcon} size={20} aria-hidden="true" />
        <div className={styles.headerText}>
          <h1 id={titleId} className={styles.title}>
            {project.name}
          </h1>
          <p className={styles.meta}>{describeProject(project)}</p>
          <p className={styles.note}>
            Saved in this browser. Showing uploaded websites inside the device frames arrives in an
            upcoming update.
          </p>
        </div>
      </header>

      <div className={styles.entry}>
        {pages.length > 1 ? (
          <>
            <label htmlFor={entryId} className={styles.label}>
              {entryPath === null ? 'Which page should open first?' : 'Start page'}
            </label>
            <Select
              id={entryId}
              className={styles.select}
              options={pageOptions}
              value={entryPath ?? ''}
              onChange={(event) => void runProjectAction(setEntry(project.id, event.target.value))}
            />
          </>
        ) : (
          <>
            <span className={styles.label}>Start page</span>
            <span className={styles.path}>{entryPath}</span>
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
        <h2 id={filesId} className={styles.label}>
          Files
        </h2>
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
    </article>
  );
}
