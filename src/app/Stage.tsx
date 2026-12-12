import { DatabaseZap } from 'lucide-react';
import { IngestProgress } from '../features/ingest/IngestProgress';
import { PreviewStage } from '../features/preview/PreviewStage';
import { sourceOf, usePreviewStore } from '../features/preview/previewStore';
import { PreviewSurface } from '../features/preview/PreviewSurface';
import { UploadSurface } from '../features/preview/UploadSurface';
import { useActiveProject, useProjectStore } from '../features/projects/projectStore';
import type { Project } from '../storage/types';
import { Button } from '../ui/Button';
import { EmptyState } from '../ui/EmptyState';
import { FirstRun } from './FirstRun';
import styles from './Stage.module.css';

/** The central area: the open project, or the first-run drop zone. */
export function Stage() {
  const project = useActiveProject();

  return (
    <section className={styles.stage} aria-label="Preview">
      {project ? (
        <ProjectPreview project={project} />
      ) : (
        <div className={styles.scroller}>
          <NoProjects />
        </div>
      )}
      <IngestProgress />
    </section>
  );
}

function ProjectPreview({ project }: { project: Project }) {
  const reloadToken = usePreviewStore((state) => state.reloadToken);
  const source = sourceOf(project);
  return (
    <PreviewStage address={source.address}>
      {project.kind === 'upload' ? (
        <UploadSurface project={project} source={source} reloadToken={reloadToken} />
      ) : (
        <PreviewSurface source={source} reloadToken={reloadToken} />
      )}
    </PreviewStage>
  );
}

function NoProjects() {
  const status = useProjectStore((state) => state.status);
  const load = useProjectStore((state) => state.load);

  if (status === 'loading') return null; // Takes a moment; avoids a flash of the drop zone.
  if (status === 'failed') {
    return (
      <EmptyState
        icon={<DatabaseZap />}
        title="Saved projects can’t be opened"
        description="The browser isn’t allowing access to its storage. This can happen in private windows or when site data is blocked."
        actions={<Button onClick={() => void load()}>Try again</Button>}
      />
    );
  }
  return <FirstRun />;
}
