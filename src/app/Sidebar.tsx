import { MonitorSmartphone, PanelLeftClose, PanelLeftOpen, Plus } from 'lucide-react';
import { ThemeToggle } from '../features/theme/ThemeToggle';
import { Button } from '../ui/Button';
import { IconButton } from '../ui/IconButton';
import { useLayoutStore } from './layoutStore';
import styles from './Sidebar.module.css';

function BrandMark() {
  return (
    <span className={styles.brandMark} aria-hidden="true">
      <MonitorSmartphone />
    </span>
  );
}

export function Sidebar() {
  const collapsed = useLayoutStore((state) => state.sidebarCollapsed);
  const toggleSidebar = useLayoutStore((state) => state.toggleSidebar);
  const openNewProject = useLayoutStore((state) => state.openNewProject);

  if (collapsed) {
    return (
      <aside className={`${styles.sidebar} ${styles.rail}`} aria-label="Projects">
        <BrandMark />
        <IconButton
          label="New project"
          icon={<Plus />}
          variant="primary"
          tooltipSide="right"
          onClick={openNewProject}
        />
        <div className={styles.spacer} />
        <ThemeToggle variant="button" tooltipSide="right" />
        <IconButton
          label="Expand sidebar"
          icon={<PanelLeftOpen />}
          tooltipSide="right"
          onClick={toggleSidebar}
        />
      </aside>
    );
  }

  return (
    <aside className={styles.sidebar} aria-label="Projects">
      <header className={styles.header}>
        <div className={styles.brand}>
          <BrandMark />
          <div className={styles.brandText}>
            <span className={styles.brandName}>Mockup Simulator</span>
            <span className={styles.brandTagline}>Website device preview</span>
          </div>
        </div>
        <IconButton label="Collapse sidebar" icon={<PanelLeftClose />} onClick={toggleSidebar} />
      </header>

      <Button variant="primary" block icon={<Plus />} onClick={openNewProject}>
        New project
      </Button>

      <section className={styles.section} aria-labelledby="projects-heading">
        <h2 id="projects-heading" className={styles.sectionTitle}>
          Projects
        </h2>
        <p className={styles.sectionEmpty}>Websites you add will appear here.</p>
      </section>

      <footer className={styles.footer}>
        <span className={styles.footerLabel}>Appearance</span>
        <ThemeToggle />
      </footer>
    </aside>
  );
}
