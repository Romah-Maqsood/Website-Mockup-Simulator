import { Monitor, Smartphone, Tablet } from 'lucide-react';
import { SegmentedControl, type SegmentOption } from '../../ui/SegmentedControl';
import { useDeviceStore } from './deviceStore';
import { CATEGORY_LABELS, type DeviceCategory } from './presets';

const CATEGORY_OPTIONS: ReadonlyArray<SegmentOption<DeviceCategory>> = [
  { value: 'desktop', label: CATEGORY_LABELS.desktop, icon: <Monitor /> },
  { value: 'tablet', label: CATEGORY_LABELS.tablet, icon: <Tablet /> },
  { value: 'mobile', label: CATEGORY_LABELS.mobile, icon: <Smartphone /> },
];

/** Desktop, tablet or mobile. Shows icons only when the surrounding CSS container is narrow. */
export function DeviceTypeControl({ disabled = false }: { disabled?: boolean }) {
  const category = useDeviceStore((state) => state.category);
  const setCategory = useDeviceStore((state) => state.setCategory);
  return (
    <SegmentedControl
      ariaLabel="Device type"
      options={CATEGORY_OPTIONS}
      value={category}
      onChange={setCategory}
      disabled={disabled}
      compactWhenNarrow
    />
  );
}
