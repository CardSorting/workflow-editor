import { create } from 'zustand';
import type { ToastProps } from '../components/ui/Toast';

type ToastType = 'success' | 'error' | 'info' | 'warning';

interface ToastState {
  toasts: ToastProps[];
  addToast: (message: string, type?: ToastType, duration?: number) => string;
  removeToast: (id: string) => void;
  toast: {
    success: (message: string, duration?: number) => string;
    error: (message: string, duration?: number) => string;
    info: (message: string, duration?: number) => string;
    warning: (message: string, duration?: number) => string;
  };
}

export const useToastStore = create<ToastState>((set): ToastState => ({
  toasts: [],
  
  addToast: (message: string, type: ToastType = 'info', duration = 5000) => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 11)}`;
    
    const toast: ToastProps = {
      id,
      message,
      type,
      duration,
      onClose: (toastId) => {
        set((state) => ({
          toasts: state.toasts.filter((t) => t.id !== toastId),
        }));
      },
    };

    set((state) => ({
      toasts: [...state.toasts, toast],
    }));
    
    return id;
  },
  
  removeToast: (id: string) => {
    set((state) => ({
      toasts: state.toasts.filter((t) => t.id !== id),
    }));
  },
  
  toast: {
    success: (message: string, duration?: number): string => {
      const store: ToastState = useToastStore.getState();
      return store.addToast(message, 'success', duration);
    },
    error: (message: string, duration?: number): string => {
      const store: ToastState = useToastStore.getState();
      return store.addToast(message, 'error', duration);
    },
    info: (message: string, duration?: number): string => {
      const store: ToastState = useToastStore.getState();
      return store.addToast(message, 'info', duration);
    },
    warning: (message: string, duration?: number): string => {
      const store: ToastState = useToastStore.getState();
      return store.addToast(message, 'warning', duration);
    },
  },
}));

