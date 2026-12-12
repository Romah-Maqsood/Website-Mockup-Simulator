import { FirstRun } from './FirstRun';
import styles from './Stage.module.css';

interface StageProps {
  hasProject: boolean;
}

/** The central area where the device mockup is shown (Phase 2). */
export function Stage({ hasProject }: StageProps) {
  return (
    <section className={styles.stage} aria-label="Preview">
      {!hasProject && <FirstRun />}
    </section>
  );
}
