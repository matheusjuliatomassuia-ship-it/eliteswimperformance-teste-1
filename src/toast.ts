// Avisos rápidos na própria tela (no lugar das caixinhas "OK" do navegador).
// Uso: toast('Dados salvos.') ou toast('Algo deu errado.', 'error')
export type ToastKind = 'success' | 'error' | 'info';
export interface ToastItem { id: number; text: string; kind: ToastKind }

type Listener = (items: ToastItem[]) => void;
let items: ToastItem[] = [];
let nextId = 1;
const listeners = new Set<Listener>();
const emit = () => listeners.forEach((fn) => fn(items));

export function toast(text: string, kind: ToastKind = 'info') {
  const id = nextId++;
  items = [...items, { id, text, kind }];
  emit();
  window.setTimeout(() => dismissToast(id), kind === 'error' ? 7000 : 4000);
}

export function dismissToast(id: number) {
  items = items.filter((t) => t.id !== id);
  emit();
}

export function onToasts(fn: Listener) {
  listeners.add(fn);
  return () => { listeners.delete(fn); };
}
