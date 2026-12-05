// Aba Perfil: ver a política de privacidade e apagar a própria conta.
import React, { useState } from 'react';
import { ShieldCheck, Trash2 } from 'lucide-react';
import { PrivacyModal } from './PrivacyPolicy';
import { deleteMyAccount } from '../auth';
import { PRIVACY_CONTACT } from '../privacy';

const CONFIRM_WORD = 'APAGAR';

const AccountPrivacy: React.FC<{ userId: string; isCoach: boolean }> = ({ userId, isCoach }) => {
  const [showPolicy, setShowPolicy] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const handleDelete = async () => {
    if (typed.trim().toUpperCase() !== CONFIRM_WORD || busy) return;
    setBusy(true);
    setError('');
    const err = await deleteMyAccount(userId);
    setBusy(false);
    if (err) setError(err);
    // Sem erro: a sessão foi encerrada e o App volta para a tela de login.
  };

  return (
    <div className="bg-surface border border-white/5 rounded-3xl p-6 md:p-8 space-y-6">
      <h3 className="text-sm font-black text-white uppercase italic tracking-widest flex items-center">
        <ShieldCheck size={18} className="mr-2 text-sky-400" /> Privacidade e conta
      </h3>

      <div className="flex flex-col sm:flex-row sm:items-center gap-3 justify-between">
        <p className="text-sm text-slate-300">
          Quais dados guardamos, quem vê e onde ficam. Dúvidas: <span className="text-sky-300">{PRIVACY_CONTACT}</span>
        </p>
        <button
          type="button"
          onClick={() => setShowPolicy(true)}
          className="px-4 py-2 rounded-xl border border-sky-400/40 text-sky-300 text-[12px] font-black uppercase tracking-widest hover:bg-sky-400/10 shrink-0"
        >
          Ver política de privacidade
        </button>
      </div>

      <div className="pt-6 border-t border-white/5 space-y-3">
        <p className="text-sm text-slate-300">
          <strong className="text-red-400">Apagar minha conta:</strong> apaga na hora a sua conta e todos os seus dados
          (diário, treinos, tempos, recordes, testes, vídeos e táticas). <strong className="text-white">Não tem volta.</strong>
          {isCoach && ' Se você é técnico de uma equipe, exclua as equipes antes (aba Equipe).'}
        </p>
        {!confirming ? (
          <button
            type="button"
            onClick={() => { setConfirming(true); setTyped(''); setError(''); }}
            className="px-4 py-2 rounded-xl border border-red-500/40 text-red-400 text-[12px] font-black uppercase tracking-widest hover:bg-red-500/10 flex items-center gap-2"
          >
            <Trash2 size={16} /> Apagar minha conta
          </button>
        ) : (
          <div className="space-y-3 p-4 rounded-2xl border border-red-500/30 bg-red-500/5">
            <label htmlFor="confirm-delete" className="block text-sm text-slate-200">
              Para confirmar, digite <strong className="text-red-400">{CONFIRM_WORD}</strong>:
            </label>
            <input
              id="confirm-delete"
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              autoComplete="off"
              className="w-full sm:w-64 p-3 bg-slate-950 border border-white/10 rounded-xl font-bold text-white outline-none"
            />
            {error && <p role="alert" className="text-sm text-red-400">{error}</p>}
            <div className="flex flex-col sm:flex-row gap-3">
              <button
                type="button"
                onClick={handleDelete}
                disabled={typed.trim().toUpperCase() !== CONFIRM_WORD || busy}
                className="px-4 py-2 rounded-xl bg-red-600 text-white text-[12px] font-black uppercase tracking-widest disabled:opacity-40"
              >
                {busy ? 'Apagando...' : 'Apagar definitivamente'}
              </button>
              <button
                type="button"
                onClick={() => setConfirming(false)}
                disabled={busy}
                className="px-4 py-2 rounded-xl border border-white/10 text-slate-300 text-[12px] font-black uppercase tracking-widest hover:bg-white/5"
              >
                Cancelar
              </button>
            </div>
          </div>
        )}
      </div>

      {showPolicy && <PrivacyModal onClose={() => setShowPolicy(false)} />}
    </div>
  );
};

export default AccountPrivacy;
