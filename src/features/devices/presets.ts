/**
 * Device viewport presets: plain data, easy to extend.
 * Sizes are CSS pixels (what a website's media queries see), not physical pixels.
 * Names are generic on purpose: no brands or trademarks.
 */

export type DeviceCategory = 'desktop' | 'tablet' | 'mobile';

export interface DevicePreset {
  id: string;
  category: DeviceCategory;
  name: string;
  /** Native width: landscape for desktops, portrait for tablets and phones. */
  width: number;
  height: number;
}

export const DEVICE_CATEGORIES: readonly DeviceCategory[] = ['desktop', 'tablet', 'mobile'];

export const CATEGORY_LABELS: Record<DeviceCategory, string> = {
  desktop: 'Desktop',
  tablet: 'Tablet',
  mobile: 'Mobile',
};

export const PRESETS: readonly DevicePreset[] = [
  { id: 'desktop-1280', category: 'desktop', name: 'Laptop', width: 1280, height: 800 },
  { id: 'desktop-1366', category: 'desktop', name: 'Laptop HD', width: 1366, height: 768 },
  { id: 'desktop-1440', category: 'desktop', name: 'Desktop', width: 1440, height: 900 },
  { id: 'desktop-1920', category: 'desktop', name: 'Full HD', width: 1920, height: 1080 },
  { id: 'desktop-2560', category: 'desktop', name: 'QHD', width: 2560, height: 1440 },

  { id: 'tablet-768', category: 'tablet', name: 'Tablet', width: 768, height: 1024 },
  { id: 'tablet-800', category: 'tablet', name: 'Tablet wide', width: 800, height: 1280 },
  { id: 'tablet-820', category: 'tablet', name: 'Tablet', width: 820, height: 1180 },
  { id: 'tablet-1024', category: 'tablet', name: 'Large tablet', width: 1024, height: 1366 },

  { id: 'mobile-360', category: 'mobile', name: 'Small phone', width: 360, height: 800 },
  { id: 'mobile-375', category: 'mobile', name: 'Compact phone', width: 375, height: 667 },
  { id: 'mobile-390', category: 'mobile', name: 'Phone', width: 390, height: 844 },
  { id: 'mobile-393', category: 'mobile', name: 'Phone', width: 393, height: 852 },
  { id: 'mobile-412', category: 'mobile', name: 'Large phone', width: 412, height: 915 },
  { id: 'mobile-430', category: 'mobile', name: 'Large phone', width: 430, height: 932 },
];

export const DEFAULT_PRESET_ID: Record<DeviceCategory, string> = {
  desktop: 'desktop-1440',
  tablet: 'tablet-820',
  mobile: 'mobile-390',
};

export function findPreset(id: string | null | undefined): DevicePreset | undefined {
  return id ? PRESETS.find((preset) => preset.id === id) : undefined;
}

export function presetsFor(category: DeviceCategory): DevicePreset[] {
  return PRESETS.filter((preset) => preset.category === category);
}

export function defaultPreset(category: DeviceCategory): DevicePreset {
  const preset = findPreset(DEFAULT_PRESET_ID[category]);
  if (!preset) throw new Error(`Missing default preset for ${category}`);
  return preset;
}

/** e.g. "Phone · 390 × 844" */
export function presetLabel(preset: DevicePreset): string {
  return `${preset.name} · ${preset.width} × ${preset.height}`;
}

export function isDeviceCategory(value: unknown): value is DeviceCategory {
  return typeof value === 'string' && (DEVICE_CATEGORIES as readonly string[]).includes(value);
}
