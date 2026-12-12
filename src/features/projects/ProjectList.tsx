import {
  EllipsisVertical,
  FileText,
  FolderOpen,
  Globe,
  Link,
  Pencil,
  Replace,
  Trash2,
} from 'lucide-react';
import { openLinkForm } from '../../linkFormPage';
import type { Project } from '../../storage/types';
import { Menu, type MenuItem } from '../../ui/Menu';
import { describeProject } from './describeProject';
import { useActiveProject, useProjectStore } from './projectStore';
import styles from './ProjectList.module.css';

export type ProjectAction = 'details' | 'rename' | 'replace' | 'delete';

interface ProjectListProps {
  /** Called when an action that needs a dialog is chosen from a project's menu. */
  onAction: (action: ProjectAction, project: Project) => void;
}

export function ProjectList({ onAction }: ProjectListProps) {
  const projects = useProjectStore((state) => state.projects);
  const select = useProjectStore((state) => state.select);
  const active = useActiveProject();

  function menuItems(project: Project): MenuItem[] {
    const rename: MenuItem = {
      label: 'Rename',
      icon: <Pencil />,
      onSelect: () => onAction('rename', project),
    };
    const details: MenuItem = {
      label: 'Start page and files',
      icon: <FileText />,
      onSelect: () => onAction('details', project),
    };
    const replace: MenuItem = {
      label: 'Replace files',
      icon: <Replace />,
      onSelect: () => onAction('replace', project),
    };
    const link: MenuItem = {
      label: 'Create client link',
      icon: <Link />,
      onSelect: () => openLinkForm(project.id),
    };
    const remove: MenuItem = {
      label: 'Delete',
      icon: <Trash2 />,
      danger: true,
      onSelect: () => onAction('delete', project),
    };
    return project.kind === 'upload' ? [rename, details, replace, link, remove] : [rename, remove];
  }

  return (
    <ul className={styles.list}>
      {projects.map((project) => {
        const Icon = project.kind === 'url' ? Globe : FolderOpen;
        const isActive = project.id === active?.id;
        return (
          <li key={project.id} className={styles.item} data-active={isActive || undefined}>
            <button
              type="button"
              className={styles.open}
              aria-current={isActive ? 'true' : undefined}
              title={project.name}
              onClick={() => select(project.id)}
            >
              <Icon className={styles.icon} size={15} aria-hidden="true" />
              <span className={styles.text}>
                <span className={styles.name}>{project.name}</span>
                <span className={styles.meta}>{describeProject(project)}</span>
              </span>
            </button>
            <Menu
              className={styles.menu}
              label={`Actions for ${project.name}`}
              icon={<EllipsisVertical />}
              items={menuItems(project)}
            />
          </li>
        );
      })}
    </ul>
  );
}
