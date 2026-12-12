import { create } from 'zustand';

export type ToastTone = 'success' | 'error' | 'info';

export interface ToastMessage {
  id: number;
  tone: ToastTone;
  title: string;
  description?: string;
}

interface ToastState {
  toasts: ToastMessage[];
  show: (toast: Omit<ToastMessage, 'id'>) => number;
  dismiss: (id: number) => void;
}

/** At most this many toasts are visible; older ones are dropped. */
const MAX_VISIBLE = 4;
let nextId = 1;

export const useToastStore = create<ToastState>((set) => ({
  toasts: [],
  show: (toast) => {
    const id = nextId++;
    set((state) => ({ toasts: [...state.toasts.slice(-(MAX_VISIBLE - 1)), { ...toast, id }] }));
    return id;
  },
  dismiss: (id) => set((state) => ({ toasts: state.toasts.filter((toast) => toast.id !== id) })),
}));

/** Convenience helpers, usable from anywhere (not only from components). */
export const toast = {
  success: (title: string, description?: string) =>
    useToastStore.getState().show({ tone: 'success', title, description }),
  error: (title: string, description?: string) =>
    useToastStore.getState().show({ tone: 'error', title, description }),
  info: (title: string, description?: string) =>
    useToastStore.getState().show({ tone: 'info', title, description }),
};
