import { ExternalLink, FolderOpen, Globe, RefreshCw } from 'lucide-react';
import { DeviceControls } from '../features/devices/DeviceControls';
import { openInNewTab, sourceOf, usePreviewStore } from '../features/preview/previewStore';
import { useActiveProject } from '../features/projects/projectStore';
import { IconButton } from '../ui/IconButton';
import styles from './Toolbar.module.css';

export function Toolbar() {
  const project = useActiveProject();
  const reload = usePreviewStore((state) => state.reload);
  const site = usePreviewStore((state) => state.site);
  const disabled = project === null;
  // An uploaded website has no address to open until its files are in place.
  const canOpen =
    project?.kind === 'url' || (site?.step === 'ready' && site.contentId === project?.contentId);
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
            onClick={() => project && openInNewTab(sourceOf(project))}
            disabled={!canOpen}
          />
        </div>
      </div>
    </header>
  );
}
