// Aparece depois do login para quem ainda não aceitou a versão atual da política
// (contas criadas antes desta tela, ou quando a política mudar).
import React, { useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { PrivacyText } from './PrivacyPolicy';
import { acceptPrivacy } from '../auth';

const PrivacyConsentScreen: React.FC<{ onDecline: () => void }> = ({ onDecline }) => {
  const [checked, setChecked] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const accept = async () => {
    if (!checked || saving) return;
    setSaving(true);
    setError('');
    const err = await acceptPrivacy(); // o App libera a tela quando a conta é atualizada
    setSaving(false);
    if (err) setError(err);
  };

  return (
    <div className="flex w-full min-h-screen items-center justify-center p-4 overflow-y-auto">
      <div className="bg-surface border border-white/10 rounded-3xl w-full max-w-lg p-6 my-6">
        <h2 className="text-xl font-black text-white uppercase italic flex items-center gap-2 mb-2">
          <ShieldCheck size={22} className="text-sky-400" /> Privacidade
        </h2>
        <p className="text-sm text-slate-300 mb-4">Antes de continuar, leia como usamos os seus dados.</p>
        <div className="max-h-[50vh] overflow-y-auto pr-2 mb-4 border-y border-white/5 py-4">
          <PrivacyText />
        </div>
        <label className="flex items-start gap-3 text-sm text-slate-200 cursor-pointer">
          <input type="checkbox" checked={checked} onChange={(e) => setChecked(e.target.checked)} className="mt-1 w-4 h-4 accent-sky-500" />
          <span>Li a política de privacidade. Se tenho menos de 18 anos, meu responsável autorizou o uso.</span>
        </label>
        {error && <p role="alert" className="text-sm text-red-400 mt-3">{error}</p>}
        <div className="flex flex-col sm:flex-row gap-3 mt-5">
          <button
            type="button"
            onClick={accept}
            disabled={!checked || saving}
            className="flex-1 py-3 rounded-xl bg-sky-500 text-white text-[12px] font-black uppercase tracking-widest disabled:opacity-40"
          >
            {saving ? 'Salvando...' : 'Aceitar e continuar'}
          </button>
          <button
            type="button"
            onClick={onDecline}
            className="flex-1 py-3 rounded-xl border border-white/10 text-slate-300 text-[12px] font-black uppercase tracking-widest hover:bg-white/5"
          >
            Sair
          </button>
        </div>
      </div>
    </div>
  );
};

export default PrivacyConsentScreen;
