import { ExternalLink, FolderOpen, Globe, RefreshCw } from 'lucide-react';
import { DeviceControls } from '../features/devices/DeviceControls';
import { openInNewTab, usePreviewStore } from '../features/preview/previewStore';
import { useActiveProject } from '../features/projects/projectStore';
import { IconButton } from '../ui/IconButton';
import styles from './Toolbar.module.css';

export function Toolbar() {
  const project = useActiveProject();
  const reload = usePreviewStore((state) => state.reload);
  // Uploaded websites can't be shown in the device frames yet.
  const source = project?.kind === 'url' ? project : null;
  const disabled = source === null;
  const Icon = project?.kind === 'url' ? Globe : FolderOpen;

  return (
    <header className={styles.toolbar}>
      <div className={styles.layout}>
        <div className={styles.project}>
          {project ? (
            <>
              <Icon className={styles.projectIcon} size={15} aria-hidden="true" />
              <span className={styles.projectName} title={project.name}>
                {project.name}
              </span>
            </>
          ) : (
            <span className={styles.projectEmpty}>No project selected</span>
          )}
        </div>

        <DeviceControls disabled={disabled} />

        <div className={styles.actions}>
          <IconButton
            label="Reload preview"
            icon={<RefreshCw />}
            onClick={reload}
            disabled={disabled}
          />
          <IconButton
            label="Open in a new tab"
            icon={<ExternalLink />}
            onClick={() => source && openInNewTab(source)}
            disabled={disabled}
          />
        </div>
      </div>
    </header>
  );
}
