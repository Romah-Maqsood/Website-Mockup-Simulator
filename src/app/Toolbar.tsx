import { ExternalLink, Globe, RefreshCw, X } from 'lucide-react';
import { DeviceControls } from '../features/devices/DeviceControls';
import { openInNewTab, usePreviewStore } from '../features/preview/previewStore';
import { IconButton } from '../ui/IconButton';
import styles from './Toolbar.module.css';

export function Toolbar() {
  const source = usePreviewStore((state) => state.source);
  const { reload, close } = usePreviewStore.getState();
  const disabled = source === null;

  return (
    <header className={styles.toolbar}>
      <div className={styles.layout}>
        <div className={styles.project}>
          {source ? (
            <>
              <Globe className={styles.projectIcon} size={15} aria-hidden="true" />
              <span className={styles.projectName} title={source.url}>
                {source.name}
              </span>
              <IconButton label="Close preview" icon={<X />} size="sm" onClick={close} />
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
