import { Globe, Lock, Monitor, Smartphone, Tablet } from 'lucide-react';
import { DropZone } from '../features/ingest/DropZone';
import { Button } from '../ui/Button';
import { useLayoutStore } from './layoutStore';
import { useUploadHandler } from './useUploadHandler';
import styles from './FirstRun.module.css';

/** Shown until the first website is added: the whole stage invites a drop. */
export function FirstRun() {
  const handleUpload = useUploadHandler();
  const openDialog = useLayoutStore((state) => state.openDialog);

  return (
    <div className={styles.firstRun}>
      <div className={styles.devices} aria-hidden="true">
        <Monitor />
        <Tablet />
        <Smartphone />
      </div>
      <h1 className={styles.title}>Preview any website on any device</h1>
      <p className={styles.lead}>
        Drop an HTML file, a ZIP, or a website folder anywhere in this window. It opens straight
        away at real desktop, tablet and mobile sizes.
      </p>
      <DropZone onFiles={handleUpload} />
      <Button
        variant="ghost"
        size="sm"
        icon={<Globe />}
        className={styles.urlLink}
        onClick={() => openDialog({ type: 'new' })}
      >
        Or preview a website address
      </Button>
      <p className={styles.note}>
        <Lock size={13} aria-hidden="true" />
        Files stay on this computer, unless you share them with a client link.
      </p>
    </div>
  );
}
