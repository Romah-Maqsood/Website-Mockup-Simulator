import {
  ExternalLink,
  Monitor,
  RefreshCw,
  RotateCwSquare,
  Smartphone,
  Tablet,
  Undo2,
} from 'lucide-react';
import { IconButton } from '../ui/IconButton';
import { Input } from '../ui/Input';
import { SegmentedControl, type SegmentOption } from '../ui/SegmentedControl';
import { Select } from '../ui/Select';
import styles from './Toolbar.module.css';

type DeviceCategory = 'desktop' | 'tablet' | 'mobile';

const DEVICE_OPTIONS: ReadonlyArray<SegmentOption<DeviceCategory>> = [
  { value: 'desktop', label: 'Desktop', icon: <Monitor /> },
  { value: 'tablet', label: 'Tablet', icon: <Tablet /> },
  { value: 'mobile', label: 'Mobile', icon: <Smartphone /> },
];

// Layout placeholders only: Phase 2 replaces these with the device engine
// (presets, custom sizes, rotation and zoom wired to the live preview).
const PLACEHOLDER_PRESETS = [{ value: 'desktop-1440', label: 'Desktop · 1440 × 900' }];
const PLACEHOLDER_ZOOM = [{ value: 'fit', label: 'Fit' }];
const noop = () => {};

interface ToolbarProps {
  projectName: string | null;
}

export function Toolbar({ projectName }: ToolbarProps) {
  const disabled = projectName === null;

  return (
    <header className={styles.toolbar}>
      <div className={styles.layout}>
        <div className={styles.project}>
          {projectName ? (
            <span className={styles.projectName}>{projectName}</span>
          ) : (
            <span className={styles.projectEmpty}>No project selected</span>
          )}
        </div>

        <div className={styles.controls} role="group" aria-label="Device controls">
          <SegmentedControl
            ariaLabel="Device type"
            options={DEVICE_OPTIONS}
            value="desktop"
            onChange={noop}
            disabled={disabled}
            compactWhenNarrow
          />
          <span className={styles.divider} aria-hidden="true" />
          <Select aria-label="Device preset" options={PLACEHOLDER_PRESETS} disabled={disabled} />
          <div className={styles.dimensions}>
            <Input
              aria-label="Viewport width"
              adornment="W"
              className={styles.dimension}
              value="1440"
              inputMode="numeric"
              readOnly
              disabled={disabled}
            />
            <span className={styles.times} aria-hidden="true">
              ×
            </span>
            <Input
              aria-label="Viewport height"
              adornment="H"
              className={styles.dimension}
              value="900"
              inputMode="numeric"
              readOnly
              disabled={disabled}
            />
          </div>
          <IconButton label="Rotate" icon={<RotateCwSquare />} disabled={disabled} />
          <IconButton label="Reset to preset size" icon={<Undo2 />} disabled={disabled} />
          <span className={styles.divider} aria-hidden="true" />
          <Select aria-label="Zoom" options={PLACEHOLDER_ZOOM} disabled={disabled} />
        </div>

        <div className={styles.actions}>
          <IconButton label="Reload preview" icon={<RefreshCw />} disabled={disabled} />
          <IconButton label="Open in a new tab" icon={<ExternalLink />} disabled={disabled} />
        </div>
      </div>
    </header>
  );
}
