import { useEffect } from 'react';
import { DropOverlay } from '../features/ingest/DropOverlay';
import { useWindowDrop } from '../features/ingest/useWindowDrop';
import { usePruneSites } from '../features/preview/usePruneSites';
import { useProjectStore } from '../features/projects/projectStore';
import { cx } from '../ui/cx';
import { ToastRegion } from '../ui/ToastRegion';
import { ProjectDialogs } from './ProjectDialogs';
import { Sidebar } from './Sidebar';
import { Stage } from './Stage';
import { StatusBar } from './StatusBar';
import { Toolbar } from './Toolbar';
import { useLayoutStore } from './layoutStore';
import { useUploadHandler } from './useUploadHandler';
import styles from './AppShell.module.css';

export function AppShell() {
  const sidebarCollapsed = useLayoutStore((state) => state.sidebarCollapsed);
  const handleUpload = useUploadHandler();
  useWindowDrop(handleUpload);
  usePruneSites();

  // Read saved projects at startup, and again on return to this window in case
  // they were changed in another tab.
  const load = useProjectStore((state) => state.load);
  useEffect(() => {
    const reload = () => void load();
    reload();
    window.addEventListener('focus', reload);
    return () => window.removeEventListener('focus', reload);
  }, [load]);

  return (
    <div className={cx(styles.shell, sidebarCollapsed && styles.collapsed)}>
      <Sidebar />
      <main className={styles.main}>
        <Toolbar />
        <Stage />
        <StatusBar />
      </main>
      <ProjectDialogs />
      <DropOverlay />
      <ToastRegion />
    </div>
  );
}
