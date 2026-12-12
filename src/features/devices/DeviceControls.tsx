import { Monitor, RotateCwSquare, Smartphone, Tablet, Undo2 } from 'lucide-react';
import { IconButton } from '../../ui/IconButton';
import { SegmentedControl, type SegmentOption } from '../../ui/SegmentedControl';
import { Select, type SelectOption } from '../../ui/Select';
import { DimensionInput } from './DimensionInput';
import { ZOOM_LEVELS, useCurrentViewport, useDeviceStore, type ZoomLevel } from './deviceStore';
import { CATEGORY_LABELS, presetLabel, presetsFor, type DeviceCategory } from './presets';
import { isRotatable, isViewportAtDefault, orientationOf } from './viewport';
import styles from './DeviceControls.module.css';

const CATEGORY_OPTIONS: ReadonlyArray<SegmentOption<DeviceCategory>> = [
  { value: 'desktop', label: CATEGORY_LABELS.desktop, icon: <Monitor /> },
  { value: 'tablet', label: CATEGORY_LABELS.tablet, icon: <Tablet /> },
  { value: 'mobile', label: CATEGORY_LABELS.mobile, icon: <Smartphone /> },
];

const CUSTOM = 'custom';

const ZOOM_OPTIONS: SelectOption[] = [
  { value: 'fit', label: 'Fit' },
  ...ZOOM_LEVELS.map((level) => ({ value: String(level), label: `${level * 100}%` })),
];

function parseZoom(value: string): ZoomLevel {
  return value === 'fit' ? 'fit' : Number(value);
}

interface DeviceControlsProps {
  disabled: boolean;
}

/** Device type, preset, exact size, rotation, reset and zoom. */
export function DeviceControls({ disabled }: DeviceControlsProps) {
  const category = useDeviceStore((state) => state.category);
  const zoom = useDeviceStore((state) => state.zoom);
  const { setCategory, selectPreset, resize, rotate, reset, setZoom } = useDeviceStore.getState();
  const viewport = useCurrentViewport();

  const presetOptions: SelectOption[] = presetsFor(category).map((preset) => ({
    value: preset.id,
    label: presetLabel(preset),
  }));
  if (viewport.presetId === null) presetOptions.push({ value: CUSTOM, label: 'Custom size' });

  const rotatable = isRotatable(category);
  const nextOrientation = orientationOf(viewport) === 'portrait' ? 'landscape' : 'portrait';

  return (
    <div className={styles.controls} role="group" aria-label="Device controls">
      <SegmentedControl
        ariaLabel="Device type"
        options={CATEGORY_OPTIONS}
        value={category}
        onChange={setCategory}
        disabled={disabled}
        compactWhenNarrow
      />
      <span className={styles.divider} aria-hidden="true" />
      <Select
        aria-label="Device preset"
        className={styles.preset}
        options={presetOptions}
        value={viewport.presetId ?? CUSTOM}
        onChange={(event) => {
          if (event.target.value !== CUSTOM) selectPreset(event.target.value);
        }}
        disabled={disabled}
      />
      <div className={styles.dimensions}>
        <DimensionInput
          key={`w-${viewport.width}`}
          axis="width"
          value={viewport.width}
          onCommit={(width) => resize({ width })}
          disabled={disabled}
          className={styles.dimension}
        />
        <span className={styles.times} aria-hidden="true">
          ×
        </span>
        <DimensionInput
          key={`h-${viewport.height}`}
          axis="height"
          value={viewport.height}
          onCommit={(height) => resize({ height })}
          disabled={disabled}
          className={styles.dimension}
        />
      </div>
      <IconButton
        label={rotatable ? `Rotate to ${nextOrientation}` : 'Rotate (tablet and mobile only)'}
        icon={<RotateCwSquare />}
        onClick={rotate}
        disabled={disabled || !rotatable}
      />
      <IconButton
        label="Reset to preset size"
        icon={<Undo2 />}
        onClick={reset}
        disabled={disabled || isViewportAtDefault(viewport, category)}
      />
      <span className={styles.divider} aria-hidden="true" />
      <Select
        aria-label="Zoom"
        options={ZOOM_OPTIONS}
        value={String(zoom)}
        onChange={(event) => setZoom(parseZoom(event.target.value))}
        disabled={disabled}
      />
    </div>
  );
}
