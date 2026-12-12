import { create } from 'zustand';
import { persist } from 'zustand/middleware';

/** The open dialog, if any. Only one can be open at a time. */
export type OpenDialog =
  | {
      type: 'new';
      /** Go on to create a client link once the upload is saved. */ createLink?: boolean;
    }
  | { type: 'details' | 'replace' | 'rename' | 'delete'; projectId: string };

interface LayoutState {
  sidebarCollapsed: boolean;
  dialog: OpenDialog | null;
  toggleSidebar: () => void;
  openDialog: (dialog: OpenDialog) => void;
  closeDialog: () => void;
}

export const useLayoutStore = create<LayoutState>()(
  persist(
    (set) => ({
      sidebarCollapsed: false,
      dialog: null,
      toggleSidebar: () => set((state) => ({ sidebarCollapsed: !state.sidebarCollapsed })),
      openDialog: (dialog) => set({ dialog }),
      closeDialog: () => set({ dialog: null }),
    }),
    {
      name: 'wms-layout',
      // Only remember the sidebar; dialogs always start closed.
      partialize: (state) => ({ sidebarCollapsed: state.sidebarCollapsed }),
    },
  ),
);
