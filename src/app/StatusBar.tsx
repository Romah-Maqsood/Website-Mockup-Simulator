import { cx } from '../ui/cx';
import styles from './StatusBar.module.css';

interface StatusBarProps {
  projectName: string | null;
}

/** Bottom bar. Phase 2+ adds viewport size, scale, orientation and diagnostics. */
export function StatusBar({ projectName }: StatusBarProps) {
  return (
    <footer className={styles.statusBar}>
      <div className={styles.group}>
        <span className={cx(styles.dot, projectName && styles.dotActive)} aria-hidden="true" />
        <span>{projectName ?? 'Ready'}</span>
      </div>
      <div className={styles.group}>
        <span>Drop files anywhere to preview</span>
      </div>
    </footer>
  );
}
