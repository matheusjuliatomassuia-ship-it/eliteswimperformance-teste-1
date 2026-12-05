
import React, { useState, useEffect, useRef } from 'react';
import { toast } from '../toast';
import { User, Mail, Shield, Award, MapPin, Camera, KeyRound, Calendar, ChevronRight, Trash2, Plus, Save, LogOut, Settings, ShieldCheck, RefreshCw, CloudUpload, Sparkles, Database, CheckCircle2, Lock, FileText, Link as LinkIcon, UserPlus, Eye, EyeOff } from 'lucide-react';
import { UserRole } from '../../types';
import { athleteCategory, seasonYear } from '../utils/category';
import AthleteTeams from './AthleteTeams';
import AccountPrivacy from './AccountPrivacy';
import InstallApp from './InstallApp';
import DiaryReminder from './DiaryReminder';
interface ProfileProps {
  user: {
    id: string;
    name: string;
    email: string;
    role: UserRole;
    photoUrl?: string;
    club?: string;
    category?: string;
    birthDate?: string;
    gender?: string;
    state?: string;
    country?: string;
  };
  onLogout: () => void;
  onUpdateUser: (name: string, email: string, photoUrl?: string, club?: string, category?: string, birthDate?: string, gender?: any, state?: string, country?: string, newPassword?: string) => Promise<string | null> | void;
  onChangePassword: (currentPassword: string, newPassword: string) => Promise<string | null>;
  onSyncResults?: () => Promise<boolean>;
}

const Profile: React.FC<ProfileProps> = ({ user, onLogout, onUpdateUser, onChangePassword, onSyncResults }) => {
  const [formData, setFormData] = useState({
    name: user.name,
    email: user.email,
    club: user.club || '', 
    category: user.category || '', 
    birthDate: user.birthDate || '',
    gender: user.gender || 'M',
    state: user.state || '',
    country: user.country || '',
    currentPassword: '',
    newPassword: '',
    confirmPassword: ''
  });

  const [showPasswords, setShowPasswords] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncDone, setSyncDone] = useState(false);
  const [photoPreview, setPhotoPreview] = useState<string | undefined>(user.photoUrl);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setFormData(prev => ({ 
      ...prev, 
      name: user.name, 
      email: user.email,
      club: user.club || '',
      category: user.category || '',
      birthDate: user.birthDate || '',
      gender: user.gender || 'M',
      state: user.state || '',
      country: user.country || ''
    }));
    setPhotoPreview(user.photoUrl);
  }, [user]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    // Foto do celular tem vários MB: reduz para 256 px (JPEG) antes de guardar no perfil,
    // senão cada lista de atletas carregaria megabytes
    const reader = new FileReader();
    reader.onloadend = () => {
      const img = new Image();
      img.onload = () => {
        const max = 256;
        const scale = Math.min(1, max / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        canvas.getContext('2d')?.drawImage(img, 0, 0, canvas.width, canvas.height);
        setPhotoPreview(canvas.toDataURL('image/jpeg', 0.8));
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (user.role === 'Athlete' && !formData.birthDate) {
      toast("Informe sua data de nascimento: é por ela que o site calcula a sua categoria.", "error");
      return;
    }
    const error = await onUpdateUser(
      formData.name, 
      formData.email, 
      photoPreview, 
      formData.club, 
      formData.category, 
      formData.birthDate, 
      formData.gender as any,
      formData.state,
      formData.country
    );
    if (error) toast(error, "error"); else toast("Dados salvos.", "success");
  };

  const handleUpdatePassword = async () => {
    if (!formData.currentPassword) {
      toast("Informe a senha atual para prosseguir.", "error");
      return;
    }
    if (!formData.newPassword) {
      toast("Informe a nova senha.", "error");
      return;
    }
    if (formData.newPassword !== formData.confirmPassword) {
      toast("A nova senha e a confirmação não coincidem.", "error");
      return;
    }
    if (formData.newPassword.length < 8) {
      toast("A nova senha deve ter no mínimo 8 caracteres.", "error");
      return;
    }

    // O Supabase confere a senha atual antes de trocar
    const errorMessage = await onChangePassword(formData.currentPassword, formData.newPassword);
    if (errorMessage) {
      toast(errorMessage, "error");
      return;
    }

    toast("Senha alterada com sucesso!", "success");
    setFormData(prev => ({ ...prev, currentPassword: '', newPassword: '', confirmPassword: '' }));
  };

  const triggerSync = async () => {
    if (!onSyncResults) return;
    setIsSyncing(true);
    setSyncDone(false);
    const success = await onSyncResults();
    setTimeout(() => {
      setIsSyncing(false);
      if (success) setSyncDone(true);
    }, 1500);
  };

  return (
    <div className="max-w-5xl mx-auto space-y-8 pb-20 animate-in fade-in">
      {/* Header Profile Card */}
      <div className="hud-card p-8 rounded-2xl border border-white/5 flex flex-col md:flex-row items-center md:items-start gap-8 relative overflow-hidden shadow-2xl">
        <div className="absolute top-0 right-0 w-64 h-64 bg-primary/5 rounded-full blur-3xl pointer-events-none"></div>
        <div className="relative group cursor-pointer flex-shrink-0" onClick={() => fileInputRef.current?.click()}>
          <div className="w-32 h-32 rounded-full overflow-hidden border-4 border-white/5 ring-4 ring-primary/20 shadow-[0_0_30px_rgba(14,165,233,0.3)]">
            {photoPreview ? ( <img src={photoPreview} alt="Profile" className="w-full h-full object-cover" /> ) : (
              <div className="w-full h-full bg-gradient-to-tr from-primary to-primaryDark flex items-center justify-center text-white text-4xl font-black italic">
                {user.name.charAt(0).toUpperCase()}
              </div>
            )}
          </div>
          <div className="absolute inset-0 bg-black/60 rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"><Camera className="text-white" size={28} /></div>
          <input type="file" ref={fileInputRef} className="hidden" accept="image/*" onChange={handlePhotoChange} />
        </div>
        <div className="text-center md:text-left flex-1 relative z-10 min-w-0">
          <div className="flex flex-col md:flex-row md:items-center gap-3 mb-2">
            <h2 className="text-3xl font-black text-white italic uppercase tracking-tighter neon-text break-words">{user.name}</h2>
            <span className="px-4 py-1 rounded-lg text-[12px] font-black uppercase tracking-widest bg-primary text-white border border-primary/30 w-fit mx-auto md:mx-0 italic shadow-lg flex-shrink-0">
              {user.role === 'Coach' ? 'TÉCNICO' : 'ATLETA'}
            </span>
          </div>
          <p className="text-slate-500 font-mono text-xs mb-6 uppercase tracking-widest break-all">{user.email}</p>
          <div className="flex flex-wrap justify-center md:justify-start gap-4">
            {user.club && (
              <div className="flex items-center gap-2 px-4 py-2 bg-white/5 rounded-xl border border-white/10 shadow-sm">
                <Award size={16} className="text-primary" />
                <span className="text-[12px] font-black text-slate-300 uppercase italic tracking-widest break-words">{user.club}</span>
              </div>
            )}
            
            {(user.state || user.country) && (
              <div className="flex items-center gap-2 px-4 py-2 bg-white/5 rounded-xl border border-white/10 shadow-sm">
                <MapPin size={16} className="text-danger" />
                <span className="text-[12px] font-black text-slate-300 uppercase italic tracking-widest">
                  {user.state}{user.state && user.country ? ', ' : ''}{user.country}
                </span>
              </div>
            )}
          </div>
        </div>
        <button onClick={onLogout} className="bg-danger/10 text-danger border border-danger/20 hover:bg-danger hover:text-white px-8 py-3 rounded-xl font-black text-[12px] uppercase tracking-widest transition-all shadow-lg italic flex items-center gap-2 flex-shrink-0"><LogOut size={16} /> Sair</button>
      </div>

      {/* Equipes: o atleta entra com o código de convite do técnico (o vínculo por e-mail saiu) */}
      {user.role === 'Athlete' && <AthleteTeams athleteId={user.id} />}

      {/* Profile Parameters */}
      <div className="hud-card p-8 rounded-2xl border border-white/5 shadow-2xl relative overflow-hidden">
        <div className="flex items-center gap-3 mb-8">
          <div className="p-2 bg-primary/20 rounded-lg text-primary shadow-inner">
            <Settings size={20} />
          </div>
          <h3 className="text-lg font-black text-white italic uppercase tracking-widest">Meus dados</h3>
        </div>
        
        <form onSubmit={handleSaveProfile} className="space-y-8">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-6">
            <div className="space-y-2">
              <label className="text-[12px] font-black text-slate-500 uppercase tracking-widest ml-1">Nome Completo</label>
              <input type="text" name="name" value={formData.name} onChange={handleChange} className="w-full p-4 bg-slate-950 border border-white/10 rounded-xl font-bold text-white outline-none focus:ring-2 focus:ring-primary shadow-sm transition-all" />
            </div>

            <div className="space-y-2">
              <label className="text-[12px] font-black text-slate-500 uppercase tracking-widest ml-1">Email de Acesso</label>
              <input type="email" name="email" value={formData.email} readOnly title="O e-mail de acesso não pode ser alterado por aqui." className="w-full p-4 bg-slate-950 cursor-not-allowed border border-white/10 rounded-xl font-bold text-slate-400 outline-none focus:ring-2 focus:ring-primary shadow-sm transition-all" />
            </div>
            
            <div className="space-y-2">
              <label className="text-[12px] font-black text-slate-500 uppercase tracking-widest ml-1">Clube / Equipe</label>
              <input 
                type="text" 
                name="club" 
                value={formData.club} 
                onChange={handleChange}
                className="w-full p-4 bg-slate-950 border border-white/10 rounded-xl font-bold text-white uppercase outline-none focus:ring-2 focus:ring-primary shadow-sm transition-all italic" 
              />
            </div>

            {user.role === 'Athlete' && (() => {
              // Categoria calculada pela data de nascimento (ou corrigida pelo técnico)
              const cat = athleteCategory(formData.birthDate, user.category);
              return (
                <div className="space-y-2">
                  <label className="text-[12px] font-black text-slate-500 uppercase tracking-widest ml-1">Categoria ({seasonYear()})</label>
                  <div className="w-full p-4 bg-slate-950 border border-white/10 rounded-xl font-bold text-white">
                    {cat ? cat.name : <span className="text-slate-500 font-normal">Informe a data de nascimento</span>}
                  </div>
                  <p className="text-[12px] text-slate-400 ml-1">
                    {cat?.byCoach
                      ? 'Definida pelo seu técnico.'
                      : 'Calculada pela data de nascimento (idade que você completa neste ano). Muda sozinha na virada do ano.'}
                  </p>
                </div>
              );
            })()}

            <div className="space-y-2">
              <label className="text-[12px] font-black text-slate-500 uppercase tracking-widest ml-1">Estado</label>
              <input 
                type="text" 
                name="state" 
                value={formData.state} 
                onChange={handleChange} 
                placeholder="Ex: SÃO PAULO" 
                className="w-full p-4 bg-slate-950 border border-white/10 rounded-xl font-bold text-white uppercase outline-none focus:ring-2 focus:ring-primary shadow-sm transition-all italic" 
              />
            </div>

            <div className="space-y-2">
              <label className="text-[12px] font-black text-slate-500 uppercase tracking-widest ml-1">País</label>
              <input 
                type="text" 
                name="country" 
                value={formData.country} 
                onChange={handleChange} 
                placeholder="Ex: BR" 
                className="w-full p-4 bg-slate-950 border border-white/10 rounded-xl font-bold text-white uppercase outline-none focus:ring-2 focus:ring-primary shadow-sm transition-all italic" 
              />
            </div>

            <div className="space-y-2">
              <label className="text-[12px] font-black text-slate-500 uppercase tracking-widest ml-1">Data de Nascimento</label>
              <input 
                type="date" 
                name="birthDate" 
                value={formData.birthDate} 
                onChange={handleChange}
                className="w-full p-4 bg-slate-950 border border-white/10 rounded-xl font-bold text-white outline-none focus:ring-2 focus:ring-primary shadow-sm transition-all" 
              />
            </div>

            <div className="space-y-2">
              <label className="text-[12px] font-black text-slate-500 uppercase tracking-widest ml-1">Gênero</label>
              <select 
                name="gender" 
                value={formData.gender} 
                onChange={handleChange}
                className="w-full p-4 bg-slate-950 border border-white/10 rounded-xl font-bold text-white outline-none focus:ring-2 focus:ring-primary shadow-sm transition-all appearance-none cursor-pointer"
              >
                <option value="M">Masculino</option>
                <option value="F">Feminino</option>
              </select>
            </div>
          </div>

          <div className="pt-8 border-t border-white/5">
            <button 
              type="submit" 
              className="bg-primary text-white font-black py-4 px-10 rounded-xl hover:brightness-110 transition-all uppercase tracking-widest text-[12px] italic shadow-2xl flex items-center justify-center gap-3 active:scale-95"
            >
              <FileText size={18} /> Salvar meus dados
            </button>
          </div>
        </form>
      </div>

      {/* Segurança */}
      <div className="hud-card p-8 rounded-2xl border border-white/5 shadow-2xl">
        <div className="flex items-center gap-3 mb-8">
          <div className="p-2 bg-danger/20 rounded-lg text-danger shadow-inner">
            <ShieldCheck size={20} />
          </div>
          <h3 className="text-lg font-black text-white italic uppercase tracking-widest">Trocar senha</h3>
        </div>
        
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          <div className="space-y-2">
            <label className="text-[12px] font-black text-slate-500 uppercase tracking-widest ml-1">Senha Atual</label>
            <div className="relative">
              <input 
                type={showPasswords ? "text" : "password"} 
                name="currentPassword" 
                value={formData.currentPassword} 
                onChange={handleChange} 
                placeholder="••••••••" 
                className="w-full p-4 bg-slate-950 border border-white/10 rounded-xl font-bold text-white outline-none focus:ring-2 focus:ring-primary shadow-sm transition-all pr-12" 
              />
              <button 
                type="button" 
                onClick={() => setShowPasswords(!showPasswords)}
                className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-primary transition-colors"
              >
                {showPasswords ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>
          <div className="space-y-2">
            <label className="text-[12px] font-black text-slate-500 uppercase tracking-widest ml-1">Nova Senha</label>
            <div className="relative">
              <input 
                type={showPasswords ? "text" : "password"} 
                name="newPassword" 
                value={formData.newPassword} 
                onChange={handleChange} 
                placeholder="••••••••" 
                className="w-full p-4 bg-slate-950 border border-white/10 rounded-xl font-bold text-white outline-none focus:ring-2 focus:ring-primary shadow-sm transition-all pr-12" 
              />
              <button 
                type="button" 
                onClick={() => setShowPasswords(!showPasswords)}
                className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-primary transition-colors"
              >
                {showPasswords ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>
          <div className="space-y-2">
            <label className="text-[12px] font-black text-slate-500 uppercase tracking-widest ml-1">Confirmar Senha</label>
            <div className="relative">
              <input 
                type={showPasswords ? "text" : "password"} 
                name="confirmPassword" 
                value={formData.confirmPassword} 
                onChange={handleChange} 
                placeholder="••••••••" 
                className="w-full p-4 bg-slate-950 border border-white/10 rounded-xl font-bold text-white outline-none focus:ring-2 focus:ring-primary shadow-sm transition-all pr-12" 
              />
              <button 
                type="button" 
                onClick={() => setShowPasswords(!showPasswords)}
                className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-primary transition-colors"
              >
                {showPasswords ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>
        </div>
        
        <div className="pt-8 border-t border-white/5">
          <button 
            onClick={handleUpdatePassword}
            className="bg-primary text-white font-black py-4 px-10 rounded-xl hover:brightness-110 transition-all uppercase tracking-widest text-[12px] italic shadow-2xl flex items-center justify-center gap-3 active:scale-95"
          >
            <KeyRound size={18} /> Trocar senha
          </button>
        </div>
      </div>

      <InstallApp />

      {user.role === 'Athlete' && <DiaryReminder />}

      <AccountPrivacy userId={user.id} isCoach={user.role === 'Coach'} />
    </div>
  );
};

export default Profile;
