import { useEffect, useState } from 'react';
import { RefreshCw, RotateCwSquare } from 'lucide-react';
import type { SharedConcept } from '../../shared/shareLinks';
import { useDeviceStore } from '../features/devices/deviceStore';
import { DeviceTypeControl } from '../features/devices/DeviceTypeControl';
import { isRotatable } from '../features/devices/viewport';
import { PreviewStage } from '../features/preview/PreviewStage';
import { EmptyState } from '../ui/EmptyState';
import { IconButton } from '../ui/IconButton';
import { SegmentedControl } from '../ui/SegmentedControl';
import { SharedSurface } from './SharedSurface';
import { checkVisit, DeniedError } from './visitApi';
import styles from './Viewer.module.css';

/** How often to check that the link still works, while the page is being looked at. */
const CHECK_INTERVAL_MS = 30_000;

interface ViewerProps {
  token: string;
  name: string;
  concepts: SharedConcept[];
  /** Called when the link stops working. Must not change between renders. */
  onDenied: () => void;
}

/** The shared concepts in device frames. */
export function Viewer({ token, name, concepts, onDenied }: ViewerProps) {
  const [conceptId, setConceptId] = useState(concepts[0]?.projectId);
  const [reloadToken, setReloadToken] = useState(0);
  const category = useDeviceStore((state) => state.category);
  const rotate = useDeviceStore((state) => state.rotate);
  const concept = concepts.find((item) => item.projectId === conceptId);

  useEffect(() => {
    const check = () => {
      if (document.visibilityState !== 'visible') return;
      checkVisit(token).catch((error: unknown) => {
        if (error instanceof DeniedError) onDenied();
      });
    };
    const timer = window.setInterval(check, CHECK_INTERVAL_MS);
    document.addEventListener('visibilitychange', check);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', check);
    };
  }, [token, onDenied]);

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <h1 className={styles.name} title={name}>
          {name}
        </h1>
        <DeviceTypeControl disabled={!concept} />
        <div className={styles.actions}>
          <IconButton
            label={isRotatable(category) ? 'Rotate' : 'Rotate (tablet and mobile only)'}
            icon={<RotateCwSquare />}
            onClick={rotate}
            disabled={!concept || !isRotatable(category)}
          />
          <IconButton
            label="Reload"
            icon={<RefreshCw />}
            onClick={() => setReloadToken((current) => current + 1)}
            disabled={!concept}
          />
        </div>
      </header>
      {concept && concepts.length > 1 && (
        <nav className={styles.concepts} aria-label="Concepts">
          <SegmentedControl
            ariaLabel="Concept"
            options={concepts.map((item) => ({ value: item.projectId, label: item.name }))}
            value={concept.projectId}
            onChange={setConceptId}
          />
        </nav>
      )}
      <main className={styles.stage}>
        {concept ? (
          <PreviewStage address={concept.name}>
            <SharedSurface
              key={`${concept.projectId}#${reloadToken}`}
              token={token}
              concept={concept}
              onDenied={onDenied}
            />
          </PreviewStage>
        ) : (
          <div className={styles.empty}>
            <EmptyState
              title="Nothing to show right now"
              description="The designs aren’t available at the moment. Ask the person who sent you the link."
            />
          </div>
        )}
      </main>
    </div>
  );
}
