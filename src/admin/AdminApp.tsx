import { useEffect } from 'react';
import { useProjectStore } from '../features/projects/projectStore';
import { Button } from '../ui/Button';
import { EmptyState } from '../ui/EmptyState';
import { Spinner } from '../ui/Spinner';
import { ToastRegion } from '../ui/ToastRegion';
import { useAdminStore } from './adminStore';
import { Dashboard } from './Dashboard';
import { LoginScreen } from './LoginScreen';
import styles from './AdminApp.module.css';

/** The page at /admin: creating and managing client links. */
export default function AdminApp() {
  const status = useAdminStore((state) => state.status);
  const problem = useAdminStore((state) => state.problem);
  const load = useAdminStore((state) => state.load);
  const loadProjects = useProjectStore((state) => state.load);

  useEffect(() => {
    document.title = 'Client links · Mockup Simulator';
  }, []);

  // Also on return to this window: projects may have changed in the simulator,
  // and clients may have opened links.
  useEffect(() => {
    const reload = () => {
      void loadProjects();
      if (useAdminStore.getState().status !== 'logged-out') void load();
    };
    reload();
    window.addEventListener('focus', reload);
    return () => window.removeEventListener('focus', reload);
  }, [load, loadProjects]);

  return (
    <>
      {status === 'checking' && (
        <div className={styles.center}>
          <Spinner size={20} />
        </div>
      )}
      {status === 'failed' && (
        <div className={styles.center}>
          <EmptyState
            title="Client links aren’t available"
            description={problem}
            actions={<Button onClick={() => void load()}>Try again</Button>}
          />
        </div>
      )}
      {status === 'logged-out' && <LoginScreen />}
      {status === 'ready' && <Dashboard />}
      <ToastRegion />
    </>
  );
}
