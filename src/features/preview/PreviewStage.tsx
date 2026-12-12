import { useEffect, useRef } from 'react';
import { useCurrentViewport, useDeviceStore } from '../devices/deviceStore';
import { orientationOf } from '../devices/viewport';
import { DeviceFrame } from './DeviceFrame';
import { frameOuterSize, frameSpecFor } from './frameSpec';
import { PreviewSurface } from './PreviewSurface';
import { usePreviewStore, type PreviewSource } from './previewStore';
import { UploadSurface } from './UploadSurface';
import { computeScale } from './scale';
import type { Project } from '../../storage/types';
import { useElementSize } from './useElementSize';
import styles from './PreviewStage.module.css';

interface PreviewStageProps {
  project: Project;
  source: PreviewSource;
}

function prefersReducedMotion(): boolean {
  return (
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

/**
 * Renders the website at its exact viewport size inside a device frame, then
 * scales the whole mockup visually (CSS transform) to fit the available space.
 */
export function PreviewStage({ project, source }: PreviewStageProps) {
  const [measureRef, available] = useElementSize<HTMLDivElement>();
  const category = useDeviceStore((state) => state.category);
  const zoom = useDeviceStore((state) => state.zoom);
  const viewport = useCurrentViewport();
  const reloadToken = usePreviewStore((state) => state.reloadToken);
  const setDisplayScale = usePreviewStore((state) => state.setDisplayScale);

  const orientation = orientationOf(viewport);
  const spec = frameSpecFor(category);
  const outer = frameOuterSize(viewport, spec);
  const measured = available.width > 0 && available.height > 0;
  const scale = computeScale({ available, content: outer, zoom });

  useEffect(() => {
    if (measured) setDisplayScale(scale);
  }, [measured, scale, setDisplayScale]);

  // A short settle animation when the device, preset or orientation changes.
  const frameRef = useRef<HTMLDivElement>(null);
  const isFirstRender = useRef(true);
  const changeKey = `${category}|${viewport.presetId}|${orientation}`;
  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    const frame = frameRef.current;
    if (!frame || typeof frame.animate !== 'function' || prefersReducedMotion()) return;
    frame.animate(
      [
        { opacity: 0.35, transform: 'scale(0.97)' },
        { opacity: 1, transform: 'none' },
      ],
      { duration: 280, easing: 'cubic-bezier(0.2, 0, 0, 1)' },
    );
  }, [changeKey]);

  return (
    <div ref={measureRef} className={styles.scroller}>
      {/* Takes up the scaled size, so centring and scrolling work normally. */}
      <div
        className={styles.sizer}
        style={{
          width: outer.width * scale,
          height: outer.height * scale,
          visibility: measured ? 'visible' : 'hidden',
        }}
      >
        <div
          className={styles.scaled}
          style={{ width: outer.width, height: outer.height, transform: `scale(${scale})` }}
        >
          <DeviceFrame
            ref={frameRef}
            spec={spec}
            viewport={viewport}
            orientation={orientation}
            addressLabel={source.address}
          >
            {project.kind === 'upload' ? (
              <UploadSurface project={project} source={source} reloadToken={reloadToken} />
            ) : (
              <PreviewSurface source={source} reloadToken={reloadToken} />
            )}
          </DeviceFrame>
        </div>
      </div>
    </div>
  );
}
