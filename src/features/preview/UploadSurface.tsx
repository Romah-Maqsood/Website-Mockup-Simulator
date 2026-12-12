import { useEffect } from 'react';
import type { UploadProject } from '../../storage/types';
import { Button } from '../../ui/Button';
import { ProgressBar } from '../../ui/ProgressBar';
import { usePreviewStore, type PreviewSource } from './previewStore';
import { PreviewSurface } from './PreviewSurface';
import styles from './PreviewSurface.module.css';

interface UploadSurfaceProps {
  project: UploadProject;
  source: PreviewSource;
  reloadToken: number;
}

/** Gets an uploaded website's files to the preview host, then shows it. */
export function UploadSurface({ project, source, reloadToken }: UploadSurfaceProps) {
  const prepare = usePreviewStore((state) => state.prepare);
  const reload = usePreviewStore((state) => state.reload);
  const site = usePreviewStore((state) => state.site);

  // Only new files or a reload need preparing; a new name or start page doesn't.
  const { contentId } = project;
  useEffect(() => {
    void prepare(project);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [contentId, reloadToken, prepare]);

  const status = site?.contentId === contentId ? site : null;
  if (status?.step === 'ready') return <PreviewSurface source={source} reloadToken={reloadToken} />;

  return (
    <div className={styles.surface}>
      <div className={styles.overlay} role="status">
        {status?.step === 'failed' ? (
          <>
            <p className={styles.title}>This website can’t be shown</p>
            <p className={styles.message}>{status.reason}</p>
            <div className={styles.actions}>
              <Button size="sm" onClick={reload}>
                Try again
              </Button>
            </div>
          </>
        ) : (
          <>
            <p className={styles.message}>Opening {project.name}…</p>
            <div className={styles.progress}>
              <ProgressBar label="Preparing the website" fraction={status?.fraction || null} />
            </div>
          </>
        )}
      </div>
    </div>
  );
}
