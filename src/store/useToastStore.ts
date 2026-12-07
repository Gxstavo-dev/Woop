import { create } from "zustand";

export interface Toast {
  id: number;
  message: string;
  actionLabel?: string;
  onAction?: () => void | Promise<void>;
  /** Milisegundos visible; 0 = hasta descartarla. Default 8000. */
  durationMs?: number;
  /** Se marca al consumir la acción (p.ej. Ctrl+Z). */
  actionUsed?: boolean;
}

interface ToastState {
  toasts: Toast[];
  push: (t: Omit<Toast, "id">) => number;
  dismiss: (id: number) => void;
  /** Ejecuta la acción del toast más reciente que aún no la usó. Devuelve true si lo hizo. */
  undoLast: () => boolean;
}

let nextId = 1;

export const useToastStore = create<ToastState>((set, get) => ({
  toasts: [],
  push: (t) => {
    const id = nextId++;
    set((s) => ({ toasts: [...s.toasts, { ...t, id }] }));
    return id;
  },
  dismiss: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
  undoLast: () => {
    const toast = [...get().toasts]
      .reverse()
      .find((t) => t.onAction && !t.actionUsed);
    if (!toast) return false;
    set((s) => ({
      toasts: s.toasts.map((t) =>
        t.id === toast.id ? { ...t, actionUsed: true } : t,
      ),
    }));
    void toast.onAction?.();
    return true;
  },
}));
