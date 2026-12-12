import { useState } from 'react';
import { CloudUpload, Trash2 } from 'lucide-react';
import { formatBytes } from '../../shared/limits';
import { statusOf, type SharedProject } from '../../shared/shareLinks';
import { messageFor } from '../errors';
import { useProjectStore } from '../features/projects/projectStore';
import type { UploadProject } from '../storage/types';
import { Button } from '../ui/Button';
import { toast } from '../ui/toastStore';
import { useAdminStore } from './adminStore';
import { ConfirmDialog } from './ConfirmDialog';
import { formatDate } from './linkText';
import { Panel } from './Panel';
import { isUpToDate } from './shareProject';
import { useNow } from './useNow';
import styles from './SharedDesigns.module.css';

interface SharedDesign {
  copy: SharedProject;
  name: string;
  /** The project in this browser, if it's still here. */
  project: UploadProject | undefined;
  activeLinks: number;
}

function explainRemoval({ name, project, activeLinks }: SharedDesign): string {
  const effect =
    activeLinks > 0
      ? `Clients with a link can’t see “${name}” any more.`
      : `The copy of “${name}” is deleted.`;
  const original = project
    ? 'Your own project stays in the simulator.'
    : 'The original isn’t in this browser, so this may be the only copy.';
  return `${effect} ${original}`;
}

/** The copies on the server: what's there, whether it's current, and removing it. */
export function SharedDesigns() {
  const shared = useAdminStore((state) => state.shared);
  const links = useAdminStore((state) => state.links);
  const removeShared = useAdminStore((state) => state.removeShared);
  const projects = useProjectStore((state) => state.projects);
  const [removing, setRemoving] = useState<SharedDesign | null>(null);
  const now = useNow();

  if (shared.length === 0) return null;

  const describe = (copy: SharedProject): SharedDesign => {
    const { projectId } = copy;
    const project = projects.find(
      (candidate): candidate is UploadProject =>
        candidate.id === projectId && candidate.kind === 'upload',
    );
    const concepts = links.flatMap((link) =>
      link.allowedConcepts
        .filter((concept) => concept.projectId === projectId)
        .map(({ name }) => ({ name, isActive: statusOf(link, now) === 'active' })),
    );
    return {
      copy,
      project,
      name: project?.name ?? concepts[0]?.name ?? 'Unnamed design',
      activeLinks: concepts.filter((concept) => concept.isActive).length,
    };
  };

  return (
    <Panel
      title="Shared designs"
      description="Copies on the server. Clients see these, not the projects in your browser."
    >
      <ul>
        {shared.map(describe).map((design) => (
          <DesignItem
            key={design.copy.projectId}
            design={design}
            onRemove={() => setRemoving(design)}
          />
        ))}
      </ul>
      <ConfirmDialog
        target={removing}
        title="Remove from the server?"
        action="Remove"
        success="Removed from the server"
        failure="Couldn’t remove the design"
        onConfirm={(design) => removeShared(design.copy.projectId)}
        onClose={() => setRemoving(null)}
      >
        {explainRemoval}
      </ConfirmDialog>
    </Panel>
  );
}

function DesignItem({ design, onRemove }: { design: SharedDesign; onRemove: () => void }) {
  const { copy, name, project, activeLinks } = design;
  const upload = useAdminStore((state) => state.upload);
  const updateShared = useAdminStore((state) => state.updateShared);
  const isOutdated = project !== undefined && !isUpToDate(project, copy);
  const isUploading = upload?.projectId === copy.projectId;

  async function update() {
    if (!project) return;
    try {
      await updateShared(project);
      toast.success(`“${name}” updated`, 'Clients with a link now get the latest version.');
    } catch (error) {
      toast.error('Couldn’t update the design', messageFor(error, 'Try again.'));
    }
  }

  return (
    <li className={styles.item}>
      <div className={styles.text}>
        <h3 className={styles.name}>{name}</h3>
        <p className={styles.details}>
          {formatBytes(copy.totalBytes)} · uploaded {formatDate(copy.uploadedAt)} ·{' '}
          {activeLinks === 1 ? '1 active link' : `${activeLinks} active links`}
        </p>
        {!project && <p className={styles.details}>The original isn’t in this browser.</p>}
        {isOutdated && <p className={styles.outdated}>You’ve changed this project since.</p>}
      </div>
      {isOutdated && (
        <Button
          size="sm"
          icon={<CloudUpload />}
          loading={isUploading}
          disabled={upload !== null}
          aria-label={`Update ${name}`}
          onClick={() => void update()}
        >
          {isUploading ? `${Math.floor(upload.fraction * 100)}%` : 'Update'}
        </Button>
      )}
      <Button
        size="sm"
        variant="ghost"
        icon={<Trash2 />}
        disabled={upload !== null}
        aria-label={`Remove ${name} from the server`}
        onClick={onRemove}
      >
        Remove
      </Button>
    </li>
  );
}
