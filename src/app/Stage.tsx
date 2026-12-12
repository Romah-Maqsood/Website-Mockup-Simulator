import { IngestProgress } from '../features/ingest/IngestProgress';
import { useIngestStore } from '../features/ingest/ingestStore';
import { SiteSummary } from '../features/ingest/SiteSummary';
import { PreviewStage } from '../features/preview/PreviewStage';
import { usePreviewStore } from '../features/preview/previewStore';
import { FirstRun } from './FirstRun';
import styles from './Stage.module.css';

/** The central area: the device mockup, an uploaded website, or the first-run drop zone. */
export function Stage() {
  const source = usePreviewStore((state) => state.source);
  const site = useIngestStore((state) => state.site);

  return (
    <section className={styles.stage} aria-label="Preview">
      {source ? (
        <PreviewStage source={source} />
      ) : (
        <div className={styles.scroller}>{site ? <SiteSummary site={site} /> : <FirstRun />}</div>
      )}
      <IngestProgress />
    </section>
  );
}
