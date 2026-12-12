import { useEffect } from 'react';
import { useProjectStore } from '../projects/projectStore';
import { pruneSites } from './previewBridge';

/** Deletes the preview host's copies of websites that were deleted or replaced. */
export function usePruneSites() {
  const isReady = useProjectStore((state) => state.status === 'ready');
  // Joined into text, so this only runs again when the websites really change.
  const contentIds = useProjectStore((state) =>
    state.projects
      .flatMap((project) => (project.kind === 'upload' ? [project.contentId] : []))
      .join(' '),
  );

  useEffect(() => {
    if (!isReady) return;
    // Nothing is lost if this fails: it runs again next time.
    pruneSites(contentIds === '' ? [] : contentIds.split(' ')).catch(console.warn);
  }, [isReady, contentIds]);
}
