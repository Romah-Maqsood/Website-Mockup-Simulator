import { useEffect, useState } from 'react';
import { ExternalLink } from 'lucide-react';
import { Button } from '../../ui/Button';
import { cx } from '../../ui/cx';
import { Spinner } from '../../ui/Spinner';
import { useIsDraggingFiles } from '../ingest/useWindowDrop';
import { openInNewTab, type PreviewSource } from './previewStore';
import styles from './PreviewSurface.module.css';

/** After this long without a load event, offer help. */
const SLOW_LOAD_MS = 12_000;

/**
 * Permissions for the embedded website. Deliberately absent:
 * - allow-top-navigation: the site must not be able to navigate the simulator away.
 * - allow-downloads: no surprise downloads from previewed sites.
 * "allow-same-origin" refers to the website's own origin, never the simulator's
 * (addresses on the simulator's origin are rejected before reaching here).
 */
export const PREVIEW_SANDBOX =
  'allow-scripts allow-same-origin allow-forms allow-modals allow-popups allow-popups-to-escape-sandbox';

interface PreviewSurfaceProps {
  source: PreviewSource;
  reloadToken: number;
  /** Shared websites only work inside the client page. */
  canOpenInNewTab?: boolean;
}

/** The isolated iframe that shows the website, plus its loading states. */
export function PreviewSurface({
  source,
  reloadToken,
  canOpenInNewTab = true,
}: PreviewSurfaceProps) {
  // A new key remounts the frame: a fresh load with fresh loading state.
  return (
    <LoadingFrame
      key={`${source.url}#${reloadToken}`}
      source={source}
      canOpenInNewTab={canOpenInNewTab}
    />
  );
}

type LoadState = 'loading' | 'slow' | 'loaded';

function LoadingFrame({
  source,
  canOpenInNewTab,
}: {
  source: PreviewSource;
  canOpenInNewTab: boolean;
}) {
  const [state, setState] = useState<LoadState>('loading');
  const isDraggingFiles = useIsDraggingFiles();

  useEffect(() => {
    const timer = window.setTimeout(
      () => setState((current) => (current === 'loading' ? 'slow' : current)),
      SLOW_LOAD_MS,
    );
    return () => window.clearTimeout(timer);
  }, []);

  return (
    <div className={styles.surface}>
      <iframe
        className={cx(styles.iframe, isDraggingFiles && styles.passThrough)}
        src={source.url}
        title={`Preview of ${source.name}`}
        sandbox={PREVIEW_SANDBOX}
        allow=""
        referrerPolicy="no-referrer"
        onLoad={() => setState('loaded')}
      />
      {state !== 'loaded' && (
        <div className={styles.overlay} role="status">
          {state === 'loading' ? (
            <>
              <Spinner size={22} />
              <p className={styles.message}>Loading {source.name}…</p>
            </>
          ) : (
            <>
              <p className={styles.title}>This is taking a while</p>
              <p className={styles.message}>
                {source.kind === 'url'
                  ? 'The site may be slow, or it may not allow being shown inside another page.'
                  : 'The page may be waiting for something on the internet, or be stuck.'}
              </p>
              <div className={styles.actions}>
                <Button size="sm" onClick={() => setState('loaded')}>
                  Keep waiting
                </Button>
                {canOpenInNewTab && (
                  <Button size="sm" icon={<ExternalLink />} onClick={() => openInNewTab(source)}>
                    Open in new tab
                  </Button>
                )}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
