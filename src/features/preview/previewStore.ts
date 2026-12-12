import { create } from 'zustand';
import { persist } from 'zustand/middleware';

/**
 * What is currently being previewed. In Phase 2 this is a website address;
 * Phase 4 moves sources into saved projects (including uploaded files).
 */
export interface UrlSource {
  kind: 'url';
  url: string;
  /** Display name, e.g. "example.com". */
  name: string;
}

export type PreviewSource = UrlSource;

interface PreviewState {
  source: PreviewSource | null;
  /** Incremented to force the preview to reload. */
  reloadToken: number;
  /** The scale the mockup is currently displayed at (for the status bar). */
  displayScale: number;
  openUrl: (url: string, name: string) => void;
  close: () => void;
  reload: () => void;
  setDisplayScale: (scale: number) => void;
}

function isUrlSource(value: unknown): value is UrlSource {
  if (typeof value !== 'object' || value === null) return false;
  const record = value as Record<string, unknown>;
  return (
    record.kind === 'url' &&
    typeof record.url === 'string' &&
    /^https?:\/\//i.test(record.url) &&
    typeof record.name === 'string'
  );
}

export const usePreviewStore = create<PreviewState>()(
  persist(
    (set) => ({
      source: null,
      reloadToken: 0,
      displayScale: 1,
      openUrl: (url, name) => set({ source: { kind: 'url', url, name } }),
      close: () => set({ source: null }),
      reload: () => set((state) => ({ reloadToken: state.reloadToken + 1 })),
      setDisplayScale: (displayScale) => set({ displayScale }),
    }),
    {
      name: 'wms-preview',
      version: 1,
      partialize: ({ source }) => ({ source }),
      merge: (saved, current) => {
        const source = (saved as { source?: unknown } | undefined)?.source;
        return { ...current, source: isUrlSource(source) ? source : null };
      },
    },
  ),
);

/** Opens the current preview in a normal browser tab, isolated from the simulator. */
export function openInNewTab(source: PreviewSource) {
  window.open(source.url, '_blank', 'noopener,noreferrer');
}
