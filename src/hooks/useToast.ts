import { useState, useCallback } from 'react';

export type ToastType = 'success' | 'error' | 'warning' | 'info';

export interface Toast {
    id: string;
    type: ToastType;
    message: string;
    duration?: number;
}

let globalAddToast: ((toast: Omit<Toast, 'id'>) => void) | null = null;

/**
 * Show a toast notification from anywhere in the app.
 * Must be used after ToastProvider is mounted.
 */
export function showToast(type: ToastType, message: string, duration = 4000): void {
    if (globalAddToast) {
        globalAddToast({ type, message, duration });
    } else {
        // Fallback: log to console if toast system isn't mounted
        console.warn(`[Toast:${type}] ${message}`);
    }
}

/**
 * Hook to manage toast state. Use in the root layout component.
 */
export function useToast() {
    const [toasts, setToasts] = useState<Toast[]>([]);

    const addToast = useCallback((toast: Omit<Toast, 'id'>) => {
        const id = crypto.randomUUID();
        const newToast: Toast = { ...toast, id };
        setToasts(prev => [...prev, newToast]);

        // Auto-dismiss
        const duration = toast.duration ?? 4000;
        if (duration > 0) {
            setTimeout(() => {
                setToasts(prev => prev.filter(t => t.id !== id));
            }, duration);
        }
    }, []);

    const removeToast = useCallback((id: string) => {
        setToasts(prev => prev.filter(t => t.id !== id));
    }, []);

    // Register global handler
    globalAddToast = addToast;

    return { toasts, addToast, removeToast };
}
