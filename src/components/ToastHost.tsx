// Mostra os avisos de src/toast.ts no canto da tela.
import React, { useEffect, useState } from 'react';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';
import { ToastItem, dismissToast, onToasts } from '../toast';

const STYLE = {
  success: { box: 'bg-emerald-950/95 border-emerald-500/40 text-emerald-100', Icon: CheckCircle2, icon: 'text-emerald-400' },
  error: { box: 'bg-rose-950/95 border-rose-500/40 text-rose-100', Icon: AlertCircle, icon: 'text-rose-400' },
  info: { box: 'bg-slate-900/95 border-sky-500/40 text-slate-100', Icon: Info, icon: 'text-sky-400' },
};

const ToastHost: React.FC = () => {
  const [items, setItems] = useState<ToastItem[]>([]);
  useEffect(() => onToasts(setItems), []);

  return (
    <div className="fixed z-[200] bottom-4 right-4 left-4 sm:left-auto sm:w-96 flex flex-col gap-2 pointer-events-none" aria-live="polite">
      {items.map((t) => {
        const s = STYLE[t.kind];
        return (
          <div key={t.id} role={t.kind === 'error' ? 'alert' : 'status'} className={`pointer-events-auto flex items-start gap-3 p-4 rounded-2xl border shadow-2xl backdrop-blur ${s.box}`}>
            <s.Icon size={18} className={`shrink-0 mt-0.5 ${s.icon}`} />
            <p className="flex-1 text-sm font-semibold">{t.text}</p>
            <button type="button" onClick={() => dismissToast(t.id)} aria-label="Fechar aviso" className="text-slate-400 hover:text-white">
              <X size={16} />
            </button>
          </div>
        );
      })}
    </div>
  );
};

export default ToastHost;
