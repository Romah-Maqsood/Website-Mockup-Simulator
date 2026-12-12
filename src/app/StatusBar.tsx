import { useCurrentViewport, useDeviceStore } from '../features/devices/deviceStore';
import { CATEGORY_LABELS } from '../features/devices/presets';
import { orientationOf } from '../features/devices/viewport';
import { countFiles } from '../features/ingest/countFiles';
import { useIngestStore } from '../features/ingest/ingestStore';
import { usePreviewStore } from '../features/preview/previewStore';
import { formatScale } from '../features/preview/scale';
import { formatBytes } from '../../shared/limits';
import { cx } from '../ui/cx';
import styles from './StatusBar.module.css';

const ORIENTATION_LABELS = { portrait: 'Portrait', landscape: 'Landscape' } as const;

/** Bottom bar: what is shown, and at which size and scale. */
export function StatusBar() {
  const source = usePreviewStore((state) => state.source);
  const site = useIngestStore((state) => state.site);
  const displayScale = usePreviewStore((state) => state.displayScale);
  const category = useDeviceStore((state) => state.category);
  const zoom = useDeviceStore((state) => state.zoom);
  const viewport = useCurrentViewport();

  if (!source && site) {
    return (
      <footer className={styles.statusBar}>
        <div className={styles.group}>
          <span className={cx(styles.dot, styles.dotActive)} aria-hidden="true" />
          <span className={styles.strong}>{site.name}</span>
          <span className={styles.muted}>{site.entryPath ?? 'No start page chosen yet'}</span>
        </div>
        <div className={styles.group}>
          <span>
            {countFiles(site.files.length)} · {formatBytes(site.totalBytes)}
          </span>
        </div>
      </footer>
    );
  }

  if (!source) {
    return (
      <footer className={styles.statusBar}>
        <div className={styles.group}>
          <span className={styles.dot} aria-hidden="true" />
          <span>Ready</span>
        </div>
        <div className={styles.group}>
          <span>Drop files anywhere to preview</span>
        </div>
      </footer>
    );
  }

  return (
    <footer className={styles.statusBar}>
      <div className={styles.group}>
        <span className={cx(styles.dot, styles.dotActive)} aria-hidden="true" />
        <span className={styles.strong}>{source.name}</span>
        <span className={styles.muted}>{source.url}</span>
      </div>
      <div className={styles.group} aria-label="Viewport">
        <span>{CATEGORY_LABELS[category]}</span>
        <span className={styles.separator} aria-hidden="true" />
        <span>
          {viewport.width} × {viewport.height}
        </span>
        <span className={styles.separator} aria-hidden="true" />
        <span>{ORIENTATION_LABELS[orientationOf(viewport)]}</span>
        <span className={styles.separator} aria-hidden="true" />
        <span>
          {zoom === 'fit' ? 'Fit · ' : ''}
          {formatScale(displayScale)}
        </span>
      </div>
    </footer>
  );
}
