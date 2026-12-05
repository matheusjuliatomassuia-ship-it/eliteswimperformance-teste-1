import React, { useState } from 'react';
import { KeyRound, Eye, EyeOff, AlertCircle } from 'lucide-react';
import { setNewPassword } from '../auth';

// Aparece quando a pessoa abre o link do e-mail "Esqueci a senha".
// O Supabase já a deixa logada pelo link; aqui ela só escolhe a senha nova.
const NewPasswordScreen: React.FC<{ onDone: () => void; onCancel: () => void }> = ({ onDone, onCancel }) => {
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [show, setShow] = useState(false);
  const [error, setError] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 8) return setError('A senha precisa ter pelo menos 8 caracteres.');
    if (password !== confirm) return setError('As duas senhas não são iguais.');
    setIsSaving(true);
    const err = await setNewPassword(password);
    setIsSaving(false);
    if (err) setError(err);
    else onDone();
  };

  const inputClass =
    'w-full px-4 py-3 border border-white/10 rounded-xl focus:ring-1 focus:ring-[#0ea5e9] outline-none bg-slate-950 text-white font-bold placeholder:text-slate-400 text-center text-sm';

  return (
    <div className="fixed inset-0 bg-slate-950 flex items-center justify-center p-4 z-[9999]">
      <form onSubmit={handleSubmit} className="bg-slate-900 rounded-[2rem] w-full max-w-[340px] p-7 border-2 border-[#0ea5e9] space-y-4">
        <div className="flex flex-col items-center text-center gap-2">
          <div className="w-12 h-12 bg-[#0ea5e9] rounded-xl flex items-center justify-center">
            <KeyRound className="text-white" size={22} />
          </div>
          <h1 className="text-xl font-black text-white uppercase italic">Criar senha nova</h1>
          <p className="text-[12px] text-slate-300">Escolha uma senha com pelo menos 8 caracteres.</p>
        </div>

        <div className="space-y-1">
          <label htmlFor="np-pass" className="block text-[12px] font-bold text-slate-300 text-center">Senha nova</label>
          <div className="relative">
            <input id="np-pass" type={show ? 'text' : 'password'} value={password} onChange={(e) => setPassword(e.target.value)} className={`${inputClass} pr-12`} autoComplete="new-password" />
            <button type="button" onClick={() => setShow(!show)} aria-label={show ? 'Esconder senha' : 'Mostrar senha'} className="absolute right-3 top-1/2 -translate-y-1/2 p-2 text-slate-400">
              {show ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
        </div>
        <div className="space-y-1">
          <label htmlFor="np-confirm" className="block text-[12px] font-bold text-slate-300 text-center">Repita a senha nova</label>
          <input id="np-confirm" type={show ? 'text' : 'password'} value={confirm} onChange={(e) => setConfirm(e.target.value)} className={inputClass} autoComplete="new-password" />
        </div>

        {error && (
          <p role="alert" className="flex items-center justify-center gap-1.5 text-red-300 text-[12px] font-bold text-center">
            <AlertCircle size={14} /> {error}
          </p>
        )}

        <button type="submit" disabled={isSaving} className="w-full bg-[#0ea5e9] text-white font-black py-3 rounded-xl uppercase tracking-widest text-[12px] disabled:opacity-50">
          {isSaving ? 'Salvando...' : 'Salvar senha nova'}
        </button>
        <button type="button" onClick={onCancel} className="w-full text-[12px] font-bold text-slate-400 hover:text-white underline">
          Cancelar e sair
        </button>
      </form>
    </div>
  );
};

export default NewPasswordScreen;
