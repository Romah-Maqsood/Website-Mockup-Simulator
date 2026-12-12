import { PreviewStage } from '../features/preview/PreviewStage';
import { usePreviewStore } from '../features/preview/previewStore';
import { FirstRun } from './FirstRun';
import styles from './Stage.module.css';

/** The central area: the device mockup, or the first-run drop zone. */
export function Stage() {
  const source = usePreviewStore((state) => state.source);

  return (
    <section className={styles.stage} aria-label="Preview">
      {source ? (
        <PreviewStage source={source} />
      ) : (
        <div className={styles.scroller}>
          <FirstRun />
        </div>
      )}
    </section>
  );
}
