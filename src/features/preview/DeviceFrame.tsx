import type { CSSProperties, ReactNode, Ref } from 'react';
import { Lock } from 'lucide-react';
import { cx } from '../../ui/cx';
import type { Orientation, Size } from '../devices/viewport';
import { frameOuterSize, type FrameSpec } from './frameSpec';
import styles from './DeviceFrame.module.css';

interface DeviceFrameProps {
  spec: FrameSpec;
  viewport: Size;
  orientation: Orientation;
  /** Shown in the desktop browser's address bar. */
  addressLabel: string;
  children: ReactNode;
  ref?: Ref<HTMLDivElement>;
}

/**
 * Draws a generic device around the website. The screen area is exactly the
 * viewport size; the frame only adds space around it.
 *
 * The screen element always stays in the same position in the tree, so
 * switching device type or rotating never reloads the website.
 */
export function DeviceFrame({
  spec,
  viewport,
  orientation,
  addressLabel,
  children,
  ref,
}: DeviceFrameProps) {
  const outer = frameOuterSize(viewport, spec);
  const { insets } = spec;
  const isHardware = spec.kind !== 'browser';

  const frameStyle: CSSProperties = {
    width: outer.width,
    height: outer.height,
    borderRadius: spec.outerRadius,
  };
  const screenStyle: CSSProperties = {
    top: insets.top,
    left: insets.left,
    width: viewport.width,
    height: viewport.height,
    borderRadius: spec.screenRadius,
  };

  return (
    <div
      ref={ref}
      className={cx(styles.frame, styles[spec.kind], styles[orientation])}
      style={frameStyle}
    >
      {spec.kind === 'browser' && (
        <div className={styles.browserBar} style={{ height: insets.top - 1 }} aria-hidden="true">
          <span className={styles.dots}>
            <span />
            <span />
            <span />
          </span>
          <span className={styles.address}>
            <Lock size={11} />
            <span className={styles.addressText}>{addressLabel}</span>
          </span>
          <span className={styles.barSpacer} />
        </div>
      )}
      {spec.kind === 'tablet' && <span className={styles.bezelCamera} aria-hidden="true" />}
      {spec.kind === 'phone' && (
        <>
          <span className={cx(styles.button, styles.power)} aria-hidden="true" />
          <span className={cx(styles.button, styles.volumeUp)} aria-hidden="true" />
          <span className={cx(styles.button, styles.volumeDown)} aria-hidden="true" />
        </>
      )}
      <div className={cx(styles.screen, isHardware && styles.hardwareScreen)} style={screenStyle}>
        {children}
        {spec.kind === 'phone' && <span className={styles.punchHole} aria-hidden="true" />}
      </div>
    </div>
  );
}
