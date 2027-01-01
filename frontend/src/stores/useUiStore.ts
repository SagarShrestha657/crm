import { create } from 'zustand';

export type ToastSeverity = 'success' | 'error' | 'warning' | 'info';

interface ToastMessage {
  id: number;
  message: string;
  severity: ToastSeverity;
}

interface UiState {
  mobileDrawerOpen: boolean;
  toast: ToastMessage | null;
  setMobileDrawerOpen: (open: boolean) => void;
  toggleMobileDrawer: () => void;
  notify: (message: string, severity?: ToastSeverity) => void;
  clearToast: () => void;
}

export const useUiStore = create<UiState>((set) => ({
  mobileDrawerOpen: false,
  toast: null,
  setMobileDrawerOpen: (open) => set({ mobileDrawerOpen: open }),
  toggleMobileDrawer: () => set((s) => ({ mobileDrawerOpen: !s.mobileDrawerOpen })),
  notify: (message, severity = 'success') => set({ toast: { id: Date.now(), message, severity } }),
  clearToast: () => set({ toast: null }),
}));
