import { DropOverlay } from '../features/ingest/DropOverlay';
import { useWindowDrop } from '../features/ingest/useWindowDrop';
import { cx } from '../ui/cx';
import { ToastRegion } from '../ui/ToastRegion';
import { NewProjectDialog } from './NewProjectDialog';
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

  // Replaced by the active project from the project store in Phase 4.
  const activeProjectName: string | null = null;

  return (
    <div className={cx(styles.shell, sidebarCollapsed && styles.collapsed)}>
      <Sidebar />
      <main className={styles.main}>
        <Toolbar projectName={activeProjectName} />
        <Stage hasProject={activeProjectName !== null} />
        <StatusBar projectName={activeProjectName} />
      </main>
      <NewProjectDialog />
      <DropOverlay />
      <ToastRegion />
    </div>
  );
}
