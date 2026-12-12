import { useEffect, useState } from 'react';
import type { SharedConcept } from '../../shared/shareLinks';
import { config } from '../config';
import { messageFor } from '../errors';
import { PreviewSurface } from '../features/preview/PreviewSurface';
import surface from '../features/preview/PreviewSurface.module.css';
import { Button } from '../ui/Button';
import { Spinner } from '../ui/Spinner';
import { DeniedError, getTicket } from './visitApi';

interface SharedSurfaceProps {
  token: string;
  concept: SharedConcept;
  /** Must not change between renders. */
  onDenied: () => void;
}

/** Opens a shared website. Mount it again, with a new key, to reload. */
export function SharedSurface({ token, concept, onDenied }: SharedSurfaceProps) {
  const [url, setUrl] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const { projectId, name } = concept;

  useEffect(() => {
    let outdated = false;
    getTicket(token).then(
      (ticket) => {
        if (outdated) return;
        const query = new URLSearchParams({ ticket, project: projectId });
        setUrl(`${config.previewOrigin}/enter?${query}`);
      },
      (error: unknown) => {
        if (outdated) return;
        if (error instanceof DeniedError) onDenied();
        else setProblem(messageFor(error, 'Something went wrong.'));
      },
    );
    return () => {
      outdated = true;
    };
  }, [token, projectId, attempt, onDenied]);

  if (url) {
    return (
      <PreviewSurface
        source={{ kind: 'upload', name, url, address: name }}
        reloadToken={0}
        canOpenInNewTab={false}
      />
    );
  }
  return (
    <div className={surface.surface}>
      <div className={surface.overlay} role="status">
        {problem ? (
          <>
            <p className={surface.title}>This design can’t be shown</p>
            <p className={surface.message}>{problem}</p>
            <div className={surface.actions}>
              <Button
                size="sm"
                onClick={() => {
                  setProblem(null);
                  setAttempt(attempt + 1);
                }}
              >
                Try again
              </Button>
            </div>
          </>
        ) : (
          <>
            <Spinner size={22} />
            <p className={surface.message}>Loading {name}…</p>
          </>
        )}
      </div>
    </div>
  );
}
