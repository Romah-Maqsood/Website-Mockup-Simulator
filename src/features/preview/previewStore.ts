import { create } from 'zustand';

/** What the device frame shows. */
export interface PreviewSource {
  url: string;
  /** Display name, e.g. "example.com". */
  name: string;
}

interface PreviewState {
  /** Incremented to force the preview to reload. */
  reloadToken: number;
  /** The scale the mockup is currently displayed at (for the status bar). */
  displayScale: number;
  reload: () => void;
  setDisplayScale: (scale: number) => void;
}

export const usePreviewStore = create<PreviewState>()((set) => ({
  reloadToken: 0,
  displayScale: 1,
  reload: () => set((state) => ({ reloadToken: state.reloadToken + 1 })),
  setDisplayScale: (displayScale) => set({ displayScale }),
}));

/** Opens a website in a normal browser tab, isolated from the simulator. */
export function openInNewTab(source: PreviewSource) {
  window.open(source.url, '_blank', 'noopener,noreferrer');
}
