import { useState } from 'react';
import { ArrowLeft, LogOut } from 'lucide-react';
import { messageFor } from '../errors';
import { ThemeToggle } from '../features/theme/ThemeToggle';
import { BrandMark } from '../ui/BrandMark';
import { Button } from '../ui/Button';
import { toast } from '../ui/toastStore';
import { useAdminStore } from './adminStore';
import { LinkForm } from './LinkForm';
import { LinkList } from './LinkList';
import { LinkReadyDialog, type ReadyLink } from './LinkReadyDialog';
import { SharedDesigns } from './SharedDesigns';
import styles from './Dashboard.module.css';

export function Dashboard() {
  const logOut = useAdminStore((state) => state.logOut);
  const [ready, setReady] = useState<ReadyLink | null>(null);

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div className={styles.brand}>
          <BrandMark />
          <h1 className={styles.title}>Client links</h1>
        </div>
        <div className={styles.actions}>
          <a className={styles.back} href="/">
            <ArrowLeft size={14} aria-hidden="true" />
            Simulator
          </a>
          <ThemeToggle tooltipSide="bottom" />
          <Button
            size="sm"
            icon={<LogOut />}
            onClick={() => {
              logOut().catch((error: unknown) => {
                toast.error('Couldn’t log out', messageFor(error, 'Try again.'));
              });
            }}
          >
            Log out
          </Button>
        </div>
      </header>
      <main className={styles.content}>
        <LinkForm onCreated={setReady} />
        <div className={styles.lists}>
          <LinkList />
          <SharedDesigns />
        </div>
      </main>
      <LinkReadyDialog ready={ready} onClose={() => setReady(null)} />
    </div>
  );
}
