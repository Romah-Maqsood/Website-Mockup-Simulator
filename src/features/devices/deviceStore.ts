import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { DEVICE_CATEGORIES, findPreset, isDeviceCategory, type DeviceCategory } from './presets';
import {
  applyPreset,
  defaultViewport,
  isRotatable,
  resetViewport,
  resizeViewport,
  rotateViewport,
  sanitizeViewport,
  type Size,
  type Viewport,
} from './viewport';

export type ZoomLevel = 'fit' | number;

/** Manual zoom choices, as scale factors (1 = 100%). */
export const ZOOM_LEVELS: readonly number[] = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 2];

export function isZoomLevel(value: unknown): value is ZoomLevel {
  return value === 'fit' || (typeof value === 'number' && ZOOM_LEVELS.includes(value));
}

interface DeviceState {
  category: DeviceCategory;
  /** Each category remembers its own viewport, so switching back restores it. */
  viewports: Record<DeviceCategory, Viewport>;
  zoom: ZoomLevel;
  setCategory: (category: DeviceCategory) => void;
  selectPreset: (presetId: string) => void;
  resize: (size: Partial<Size>) => void;
  rotate: () => void;
  reset: () => void;
  setZoom: (zoom: ZoomLevel) => void;
}

type PersistedDeviceState = Pick<DeviceState, 'category' | 'viewports' | 'zoom'>;

function initialViewports(): Record<DeviceCategory, Viewport> {
  return {
    desktop: defaultViewport('desktop'),
    tablet: defaultViewport('tablet'),
    mobile: defaultViewport('mobile'),
  };
}

/** Rebuilds a valid state from whatever was saved (it may come from an older version). */
export function sanitizeDeviceState(saved: unknown): PersistedDeviceState {
  const record = (typeof saved === 'object' && saved !== null ? saved : {}) as Record<
    string,
    unknown
  >;
  const savedViewports = (
    typeof record.viewports === 'object' && record.viewports !== null ? record.viewports : {}
  ) as Record<string, unknown>;

  const viewports = initialViewports();
  for (const category of DEVICE_CATEGORIES) {
    if (category in savedViewports) {
      viewports[category] = sanitizeViewport(savedViewports[category], category);
    }
  }

  return {
    category: isDeviceCategory(record.category) ? record.category : 'desktop',
    viewports,
    zoom: isZoomLevel(record.zoom) ? record.zoom : 'fit',
  };
}

export const useDeviceStore = create<DeviceState>()(
  persist(
    (set) => {
      /** Updates the viewport of the current category. */
      const updateCurrent = (update: (viewport: Viewport, category: DeviceCategory) => Viewport) =>
        set((state) => ({
          viewports: {
            ...state.viewports,
            [state.category]: update(state.viewports[state.category], state.category),
          },
        }));

      return {
        category: 'desktop',
        viewports: initialViewports(),
        zoom: 'fit',
        setCategory: (category) => set({ category }),
        selectPreset: (presetId) => {
          const preset = findPreset(presetId);
          if (!preset) return;
          set((state) => ({
            category: preset.category,
            viewports: {
              ...state.viewports,
              [preset.category]: applyPreset(state.viewports[preset.category], preset),
            },
          }));
        },
        resize: (size) =>
          updateCurrent((viewport, category) => resizeViewport(viewport, category, size)),
        rotate: () =>
          updateCurrent((viewport, category) =>
            isRotatable(category) ? rotateViewport(viewport) : viewport,
          ),
        reset: () => updateCurrent((viewport, category) => resetViewport(viewport, category)),
        setZoom: (zoom) => set({ zoom }),
      };
    },
    {
      name: 'wms-device',
      version: 1,
      partialize: ({ category, viewports, zoom }) => ({ category, viewports, zoom }),
      merge: (saved, current) => ({ ...current, ...sanitizeDeviceState(saved) }),
    },
  ),
);

export function useCurrentViewport(): Viewport {
  return useDeviceStore((state) => state.viewports[state.category]);
}
