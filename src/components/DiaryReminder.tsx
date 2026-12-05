// Perfil do atleta: ligar e desligar o lembrete do diário no celular.
import React, { useEffect, useState } from 'react';
import { Bell, BellOff, CheckCircle2, Send } from 'lucide-react';
import { PushState, REMINDER_HOURS, disablePush, enablePush, getPushState, sendTestPush } from '../push';

const MESSAGES: Partial<Record<PushState, string>> = {
  'needs-install':
    'No iPhone, o lembrete só funciona com o Swim Performance instalado na tela inicial (veja "App no celular" acima) e aberto pelo ícone. Precisa do iOS 16.4 ou mais novo.',
  unsupported:
    'Este navegador não recebe notificações do site. No Android, use o Chrome; no iPhone, instale o app na tela inicial.',
  dev: 'O lembrete só funciona no site publicado (no npm run dev ele fica desligado).',
  denied:
    'As notificações deste site estão bloqueadas. Libere em Configurações do celular (ou no cadeado ao lado do endereço) e abra esta tela de novo.',
};

const DiaryReminder: React.FC = () => {
  const [state, setState] = useState<PushState | null>(null);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const refresh = () => getPushState().then(setState).catch(() => setState('unsupported'));
  useEffect(() => { refresh(); }, []);

  const run = async (action: () => Promise<string>) => {
    setBusy(true);
    setFeedback(null);
    try {
      setFeedback({ ok: true, text: await action() });
    } catch (err) {
      const code = err instanceof Error ? err.message : '';
      setFeedback({
        ok: false,
        text:
          code === 'BLOQUEADO'
            ? 'Você bloqueou as notificações. Libere nas configurações do celular para ativar.'
            : code === 'SEM_PERMISSAO'
              ? 'Sem a permissão de notificação o lembrete não funciona. Tente de novo e toque em "Permitir".'
              : 'Não deu certo agora. Verifique a internet e tente de novo.',
      });
    } finally {
      setBusy(false);
      refresh();
    }
  };

  const button = 'px-4 py-3 rounded-xl text-[12px] font-black uppercase tracking-widest flex items-center gap-2 disabled:opacity-50';

  return (
    <div className="bg-surface border border-white/5 rounded-3xl p-6 md:p-8 space-y-4">
      <h3 className="text-sm font-black text-white uppercase italic tracking-widest flex items-center">
        <Bell size={18} className="mr-2 text-sky-400" /> Lembrete do diário
      </h3>
      <p className="text-sm text-slate-300">
        O celular avisa às {REMINDER_HOURS}, só se o diário de hoje ainda não foi preenchido. Vale para este
        aparelho: se usar mais de um, ative em cada um.
      </p>

      {state === null ? (
        <p className="text-sm text-slate-500">Verificando…</p>
      ) : MESSAGES[state] ? (
        <p className="text-sm text-amber-300">{MESSAGES[state]}</p>
      ) : state === 'on' ? (
        <>
          <p className="text-sm text-emerald-400 flex items-center gap-2">
            <CheckCircle2 size={16} /> Lembrete ativado neste aparelho.
          </p>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              disabled={busy}
              onClick={() => run(async () => {
                const n = await sendTestPush();
                return n > 0 ? 'Teste enviado. A notificação deve chegar em alguns segundos.' : 'Nenhum aparelho ativado foi encontrado.';
              })}
              className={`${button} bg-sky-500 text-white hover:bg-sky-400`}
            >
              <Send size={16} /> Enviar um teste
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => run(async () => { await disablePush(); return 'Lembrete desativado neste aparelho.'; })}
              className={`${button} bg-white/5 text-slate-300 hover:bg-white/10`}
            >
              <BellOff size={16} /> Desativar
            </button>
          </div>
        </>
      ) : (
        <button
          type="button"
          disabled={busy}
          onClick={() => run(async () => { await enablePush(); return 'Pronto! O lembrete está ativado neste aparelho.'; })}
          className={`${button} bg-sky-500 text-white hover:bg-sky-400`}
        >
          <Bell size={16} /> Ativar lembrete
        </button>
      )}

      {feedback && (
        <p className={`text-sm ${feedback.ok ? 'text-emerald-400' : 'text-amber-300'}`}>{feedback.text}</p>
      )}
    </div>
  );
};

export default DiaryReminder;
