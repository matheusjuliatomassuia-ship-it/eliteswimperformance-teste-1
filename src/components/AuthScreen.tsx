
import React, { useState } from 'react';
import LogoMark from './LogoMark';
import { ArrowRight, Trophy, ClipboardList, AlertCircle, Eye, EyeOff, MailCheck } from 'lucide-react';
import { UserRole } from '../../types';
import { signIn, signUp, requestPasswordReset, resendConfirmation, checkCoachCode } from '../auth';
import { PrivacyModal } from './PrivacyPolicy';

// O App percebe sozinho quando o login acontece (supabase.auth.onAuthStateChange),
// por isso esta tela não precisa avisar o App.
const AuthScreen: React.FC = () => {
  const [isLogin, setIsLogin] = useState(true);
  const [role, setRole] = useState<UserRole>('Athlete');
  const [showPassword, setShowPassword] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: ''
  });
  const [error, setError] = useState('');
  const [isAnimatingError, setIsAnimatingError] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isForgot, setIsForgot] = useState(false);       // tela "Esqueci a senha"
  const [info, setInfo] = useState('');                  // mensagem de sucesso (e-mail enviado)
  const [resendEmail, setResendEmail] = useState('');    // e-mail para reenviar a confirmação
  const [acceptedPrivacy, setAcceptedPrivacy] = useState(false); // caixa da política no cadastro
  const [coachCode, setCoachCode] = useState('');                // código de técnico (só no cadastro de técnico)
  const [showPrivacy, setShowPrivacy] = useState(false);

  const goTo = (login: boolean, forgot = false) => {
    setIsLogin(login);
    setIsForgot(forgot);
    setError('');
    setInfo('');
    setResendEmail('');
  };

  const handleResend = async () => {
    setIsSubmitting(true);
    const err = await resendConfirmation(resendEmail);
    setIsSubmitting(false);
    if (err) showError(err);
    else { setError(''); setInfo(`Enviamos de novo o link de confirmação para ${resendEmail}. Confira também o spam.`); }
  };

  const showError = (message: string) => {
    setError(message);
    setIsAnimatingError(true);
    setTimeout(() => setIsAnimatingError(false), 400);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setError('');
    setInfo('');
    setResendEmail('');
    setIsAnimatingError(false);

    // Esqueci a senha: só precisa do e-mail
    if (isForgot) {
      if (!formData.email.trim()) {
        showError('Informe o e-mail da sua conta.');
        return;
      }
      setIsSubmitting(true);
      const err = await requestPasswordReset(formData.email);
      setIsSubmitting(false);
      if (err) showError(err);
      else setInfo(`Se existir uma conta com ${formData.email.trim()}, enviamos um link para criar uma senha nova. Confira também o spam. O link vale por 1 hora.`);
      return;
    }

    if (!formData.email || !formData.password) {
      showError('Por favor, preencha todos os campos obrigatórios.');
      return;
    }

    if (!isLogin && !formData.name.trim()) {
      showError('Por favor, informe seu nome.');
      return;
    }

    if (!isLogin && formData.password.length < 8) {
      showError('A senha precisa ter pelo menos 8 caracteres.');
      return;
    }

    if (!isLogin && role === 'Coach' && !coachCode.trim()) {
      showError('Informe o código de técnico. Peça à coordenação da equipe.');
      return;
    }

    if (!isLogin && !acceptedPrivacy) {
      showError('Para criar a conta, marque que leu a política de privacidade.');
      return;
    }

    setIsSubmitting(true);
    if (isLogin) {
      const errorMessage = await signIn(formData.email, formData.password);
      setIsSubmitting(false);
      if (errorMessage) {
        showError(errorMessage);
        if (errorMessage.startsWith('Confirme seu e-mail')) setResendEmail(formData.email.trim());
      }
      // Sem erro: o App detecta a sessão nova e abre o sistema.
      return;
    }

    if (role === 'Coach') {
      const ok = await checkCoachCode(coachCode);
      if (ok !== true) {
        setIsSubmitting(false);
        showError(ok === false
          ? 'Código de técnico inválido. Peça o código à coordenação da equipe.'
          : 'Sem conexão com o servidor. Verifique sua internet.');
        return;
      }
    }

    const result = await signUp(formData.name, formData.email, formData.password, role, coachCode);
    setIsSubmitting(false);
    if (result.error) {
      showError(result.error);
    } else if (result.needsConfirmation) {
      // Conta criada, falta confirmar o e-mail: volta para "Entrar" com o aviso
      const email = formData.email.trim();
      goTo(true);
      setFormData({ ...formData, password: '' });
      setInfo(`Conta criada! Enviamos um link de confirmação para ${email}. Abra o e-mail (confira também o spam) e depois entre aqui.`);
      setResendEmail(email);
    }
    // Sem confirmação pendente: o App detecta a sessão nova e abre o sistema.
  };

  return (
    <div className="fixed inset-0 bg-slate-950 flex items-center justify-center p-4 z-[9999]">
      {/* Background Decor */}
      <div className="absolute inset-0 overflow-hidden opacity-20 pointer-events-none">
        <div className="absolute -top-24 -left-24 w-80 h-80 bg-[#0ea5e9] rounded-full blur-[100px]"></div>
        <div className="absolute -bottom-24 -right-24 w-80 h-80 bg-blue-600 rounded-full blur-[100px]"></div>
      </div>

      <div className={`bg-slate-900 rounded-[2rem] shadow-[0_20px_70px_-15px_rgba(0,0,0,0.5)] w-full max-w-[320px] flex flex-col items-center animate-in fade-in zoom-in-95 duration-500 p-7 relative z-10 border-2 ${error ? 'border-danger' : 'border-[#0ea5e9]'} ${isAnimatingError ? 'animate-jump-once' : ''}`}>
        
        {/* Logo Section */}
        <div className="flex flex-col items-center mb-6 w-full">
          <LogoMark size={56} className="mb-4" />
          <h1 className="text-2xl font-black text-white tracking-tighter uppercase italic leading-none text-center text-wrap">Swim Performance</h1>
          <p className="text-blue-400/60 text-[12px] font-bold uppercase tracking-[0.2em] mt-2 text-center">Gestão de treino e desempenho</p>
        </div>

        {/* Role Selection (só no cadastro; no login o papel vem do perfil salvo) */}
        {!isLogin && (
        <div className="grid grid-cols-2 gap-2 mb-6 w-full">
          <button
            type="button"
            onClick={() => setRole('Athlete')}
            className={`p-4 rounded-2xl border-2 flex flex-col items-center justify-center transition-all ${role === 'Athlete' ? 'border-[#0ea5e9] bg-[#0ea5e9]/10 text-[#0ea5e9]' : 'border-slate-800 bg-slate-800/50 text-slate-500 hover:border-slate-700'}`}
          >
            <Trophy size={20} className="mb-1.5" />
            <span className="text-[12px] font-black uppercase tracking-widest">Atleta</span>
          </button>
          <button
            type="button"
            onClick={() => setRole('Coach')}
            className={`p-4 rounded-2xl border-2 flex flex-col items-center justify-center transition-all ${role === 'Coach' ? 'border-[#0ea5e9] bg-[#0ea5e9]/10 text-[#0ea5e9]' : 'border-slate-800 bg-slate-800/50 text-slate-500 hover:border-slate-700'}`}
          >
            <ClipboardList size={20} className="mb-1.5" />
            <span className="text-[12px] font-black uppercase tracking-widest">Técnico</span>
          </button>
        </div>
        )}

        {/* Toggle Pill */}
        <div className="flex bg-slate-950 p-1 rounded-xl mb-6 border border-slate-800 w-full">
          <button
            onClick={() => goTo(true)}
            className={`flex-1 py-2 text-[12px] font-black uppercase tracking-widest rounded-lg transition-all text-center ${isLogin && !isForgot ? 'bg-slate-800 text-white shadow-md' : 'text-slate-600 hover:text-slate-400'}`}
          >
            Entrar
          </button>
          <button
            onClick={() => goTo(false)}
            className={`flex-1 py-2 text-[12px] font-black uppercase tracking-widest rounded-lg transition-all text-center ${!isLogin ? 'bg-slate-800 text-white shadow-md' : 'text-slate-600 hover:text-slate-400'}`}
          >
            Cadastrar
          </button>
        </div>

        {isForgot && (
          <p className="text-[12px] text-slate-300 text-center mb-4 leading-relaxed">
            <strong className="text-white">Esqueci a senha.</strong> Informe o e-mail da sua conta e enviaremos um link para você criar uma senha nova.
          </p>
        )}

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-4 w-full">
          {!isLogin && (
            <div className="animate-in slide-in-from-top-2 w-full">
              <label className="block text-[12px] font-black text-blue-400/80 uppercase mb-1.5 tracking-[0.15em] text-center w-full">Nome Completo</label>
              <input
                type="text"
                placeholder="Seu nome"
                value={formData.name}
                onChange={(e) => setFormData({...formData, name: e.target.value})}
                className="w-full px-4 py-3 border border-white/10 rounded-xl focus:ring-1 focus:ring-[#0ea5e9] outline-none transition-all bg-slate-950 text-white font-bold placeholder:text-slate-400 text-center text-xs shadow-sm"
              />
            </div>
          )}

          <div className="w-full">
            <label className="block text-[12px] font-black text-blue-400/80 uppercase mb-1.5 tracking-[0.15em] text-center w-full">Email de Acesso</label>
            <input
              type="email"
              placeholder="exemplo@email.com"
              value={formData.email}
              onChange={(e) => setFormData({...formData, email: e.target.value})}
              className="w-full px-4 py-3 border border-white/10 rounded-xl focus:ring-1 focus:ring-[#0ea5e9] outline-none transition-all bg-slate-950 text-white font-bold placeholder:text-slate-400 text-center text-xs shadow-sm"
            />
          </div>

          {!isForgot && (
          <div className="w-full">
            <label className="block text-[12px] font-black text-blue-400/80 uppercase mb-1.5 tracking-[0.15em] text-center w-full">Senha Privada</label>
            <div className="relative">
              <input
                type={showPassword ? "text" : "password"}
                placeholder="••••••••"
                value={formData.password}
                onChange={(e) => setFormData({...formData, password: e.target.value})}
                className="w-full px-4 py-3 border border-white/10 rounded-xl focus:ring-1 focus:ring-[#0ea5e9] outline-none transition-all bg-slate-950 text-white font-bold placeholder:text-slate-400 text-center text-xs shadow-sm pr-12"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 p-2 text-slate-400 hover:text-primary transition-colors"
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>
          )}

          {!isLogin && !isForgot && role === 'Coach' && (
            <div className="w-full animate-in slide-in-from-top-2">
              <label htmlFor="coach-code" className="block text-[12px] font-black text-blue-400/80 uppercase mb-1.5 tracking-[0.15em] text-center w-full">Código de técnico</label>
              <input
                id="coach-code"
                type="text"
                autoComplete="off"
                placeholder="XXXXX-XXXXX"
                value={coachCode}
                onChange={(e) => setCoachCode(e.target.value)}
                className="w-full px-4 py-3 border border-white/10 rounded-xl focus:ring-1 focus:ring-[#0ea5e9] outline-none transition-all bg-slate-950 text-white font-bold placeholder:text-slate-400 text-center text-xs shadow-sm uppercase tracking-widest"
              />
              <p className="text-[12px] text-slate-500 text-center mt-1">Só técnicos têm este código. Peça à coordenação da equipe.</p>
            </div>
          )}

          {!isLogin && !isForgot && (
            <div className="w-full flex items-start gap-2 text-left text-[12px] text-slate-300">
              <input
                id="accept-privacy"
                type="checkbox"
                checked={acceptedPrivacy}
                onChange={(e) => setAcceptedPrivacy(e.target.checked)}
                className="mt-0.5 w-4 h-4 accent-sky-500 shrink-0"
              />
              <label htmlFor="accept-privacy">
                Li a{' '}
                <button type="button" onClick={() => setShowPrivacy(true)} className="text-sky-300 underline font-bold">
                  política de privacidade
                </button>
                . Se tenho menos de 18 anos, meu responsável autorizou o uso.
              </label>
            </div>
          )}

          {error && (
            <div className="flex items-center justify-center gap-1.5 text-danger text-[12px] font-black uppercase text-center px-2 animate-in fade-in slide-in-from-top-1 w-full bg-danger/5 py-2 rounded-lg border border-danger/20">
              <AlertCircle size={12} />
              {error}
            </div>
          )}

          {info && (
            <div role="status" className="flex items-start gap-2 text-emerald-300 text-[12px] font-bold text-left px-3 py-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 w-full">
              <MailCheck size={16} className="shrink-0 mt-0.5" />
              <span>{info}</span>
            </div>
          )}

          {resendEmail && (
            <button type="button" disabled={isSubmitting} onClick={handleResend} className="w-full text-[12px] font-bold text-sky-300 hover:text-sky-200 underline">
              Não recebeu? Reenviar o e-mail de confirmação
            </button>
          )}

          <button
            type="submit"
            disabled={isSubmitting}
            className={`w-full ${error ? 'bg-danger border-rose-800' : 'bg-[#0ea5e9] border-[#0369a1]'} text-white font-black py-4 rounded-xl hover:brightness-110 transition-all transform active:scale-[0.98] shadow-2xl flex items-center justify-center uppercase tracking-[0.15em] text-[12px] group border-b-4 mt-2`}
          >
            {isSubmitting ? 'Aguarde...' : isForgot ? 'Enviar link' : isLogin ? 'Entrar no Sistema' : 'Finalizar Cadastro'}
            <ArrowRight className="ml-2 group-hover:translate-x-1 transition-transform" size={14} />
          </button>
        </form>

        {showPrivacy && <PrivacyModal onClose={() => setShowPrivacy(false)} />}

        {isLogin && (
          <button
            type="button"
            onClick={() => goTo(true, !isForgot)}
            className="mt-4 text-[12px] font-bold text-slate-400 hover:text-white underline"
          >
            {isForgot ? 'Voltar para Entrar' : 'Esqueci minha senha'}
          </button>
        )}
      </div>
    </div>
  );
};

export default AuthScreen;
