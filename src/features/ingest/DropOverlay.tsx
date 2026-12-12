import { Upload } from 'lucide-react';
import { cx } from '../../ui/cx';
import { useIsDraggingFiles } from './useWindowDrop';
import styles from './DropOverlay.module.css';

/** Full-window hint shown while files are dragged over the app. */
export function DropOverlay() {
  const isDragging = useIsDraggingFiles();
  return (
    <div className={cx(styles.overlay, isDragging && styles.visible)} aria-hidden="true">
      <div className={styles.panel}>
        <div className={styles.icon}>
          <Upload />
        </div>
        <p className={styles.title}>Drop to preview</p>
        <p className={styles.hint}>HTML file, ZIP, or website folder</p>
      </div>
    </div>
  );
}
