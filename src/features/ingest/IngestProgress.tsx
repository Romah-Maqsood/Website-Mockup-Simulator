import { Button } from '../../ui/Button';
import { ProgressBar } from '../../ui/ProgressBar';
import { useIngestStore } from './ingestStore';
import styles from './IngestProgress.module.css';

const STEP_LABELS = {
  reading: 'Reading files…',
  extracting: 'Extracting files…',
  saving: 'Saving…',
} as const;

/** Covers the stage while an upload is being read. */
export function IngestProgress() {
  const job = useIngestStore((state) => state.job);
  const cancel = useIngestStore((state) => state.cancel);
  if (!job) return null;

  const { step, fraction } = job.progress;
  return (
    <div className={styles.overlay}>
      <div className={styles.card}>
        <p className={styles.title} role="status">
          Opening “{job.name}”
        </p>
        <ProgressBar label="Upload progress" fraction={fraction} />
        <p className={styles.step}>
          <span>{STEP_LABELS[step]}</span>
          {fraction !== null && <span>{Math.round(fraction * 100)}%</span>}
        </p>
        <Button size="sm" className={styles.cancel} onClick={cancel}>
          Cancel
        </Button>
      </div>
    </div>
  );
}
