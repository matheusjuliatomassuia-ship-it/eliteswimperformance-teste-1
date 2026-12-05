import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { toast } from './toast';
import ToastHost from './components/ToastHost';
import { MOCK_GROUPS, timeToSeconds } from '../constants';
import { DailyMetric, UserRole, SwimTime, AthleteProfile, Competition, PhysicalAssessment, BiomechanicsAnalysis, Course } from '../types';
import Dashboard from './components/Dashboard';
import DailyLog from './components/DailyLog';
import Performance from './components/Performance';
import Monitoring from './components/Health';
import StrategyComponent from './components/Strategy';
import Indices from './components/Indices';
import Calculator from './components/Calculator';
import MyTimes from './components/MyTimes';
import Announcements from './components/Announcements';
import AuthScreen from './components/AuthScreen';
import NewPasswordScreen from './components/NewPasswordScreen';
import PrivacyConsentScreen from './components/PrivacyConsentScreen';
import { hasAcceptedPrivacy } from './privacy';
import { competitiveAge } from './utils/indexes';
import TeamManager from './components/TeamManager';
import TrainingPlanner from './components/TrainingPlanner';
import AthleteTraining from './components/AthleteTraining';
import Profile from './components/Profile';
import CoachArea from './components/CoachArea';
import Resources from './components/Resources';
import Assessments from './components/Assessments';
import Biomechanics from './components/Biomechanics';
import Competitions from './components/Competitions';
import Evolution from './components/Evolution';
import LogoMark from './components/LogoMark';
import { loadCompetitions, TeamCompetition } from './data/competitions';
import { loadRecords, addRecord, updateRecord, deleteRecord } from './data/athleteRecords';
import { deleteVideo, VIDEO_PREFIX } from './data/videos';
import { supabase } from './supabaseSync';
import { fetchProfile, updateProfile, changePassword, signOut, roleFromDb } from './auth';
import { loadDailyLogs, saveDailyLog, DailyLogPart } from './data/dailyLogs';
import { loadCoachTeams, athletesFromTeams } from './data/teams';
import { loadSwimTimes, insertSwimTimes, deleteSwimTimes, loadPbRecords, savePbRecords, PbRecords } from './data/swimTimes';
import { LayoutDashboard, FilePenLine, Timer, Activity, Trophy, Dumbbell, ListChecks, Clock, Megaphone, LogOut, UserCog, ClipboardList, BookOpen, Menu, X, CalendarRange, Layers, ClipboardCheck, Video, Medal, Target, Anchor, TrendingUp, Users } from 'lucide-react';

const App: React.FC = () => {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [authChecked, setAuthChecked] = useState(false); // já sabemos se há alguém logado?
  const [isRecovering, setIsRecovering] = useState(false); // entrou pelo link "Esqueci a senha"
  const [needsPrivacy, setNeedsPrivacy] = useState(false); // ainda não aceitou a política de privacidade atual
  const [isLoadingData, setIsLoadingData] = useState(false);

  const [userEmail, setUserEmail] = useState('');
  const [userName, setUserName] = useState('');
  const [userRole, setUserRole] = useState<UserRole>('Athlete');
  const [userId, setUserId] = useState<string>('');
  const [userPhoto, setUserPhoto] = useState<string | undefined>(undefined);
  const [userClub, setUserClub] = useState('');
  const [userCategory, setUserCategory] = useState('');
  const [userBirthDate, setUserBirthDate] = useState('');
  const [userGender, setUserGender] = useState<'M' | 'F'>('M');
  const [userState, setUserState] = useState('');
  const [userCountry, setUserCountry] = useState('');

  const [currentTab, setCurrentTab] = useState('performance');
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  // ─── DATA STATE ─────────────────────────────────────────────────────────────
  const [metrics, setMetrics] = useState<DailyMetric[]>([]);
  const [times, setTimes] = useState<SwimTime[]>([]);
  const [pbRecords, setPbRecords] = useState<Record<string, Record<string, Record<string, string>>>>({});
  // Competições da equipe (tabela team_items): calendário + resultados
  const [teamCompetitions, setTeamCompetitions] = useState<TeamCompetition[]>([]);
  // Formato antigo usado pelo Painel e pela Tática
  const competitions = useMemo<Competition[]>(() => teamCompetitions.map(c => ({
    id: c.id, name: c.name, date: c.startDate, endDate: c.endDate, location: c.location, priority: c.priority, groupIds: c.categoryIds,
  })), [teamCompetitions]);
  const [assessments, setAssessments] = useState<PhysicalAssessment[]>([]);
  const [biomechanics, setBiomechanics] = useState<BiomechanicsAnalysis[]>([]);
  const [managedAthletes, setManagedAthletes] = useState<AthleteProfile[]>([]);
  // Categorias fixas (Mirim a Sênior), usadas nos filtros das telas
  const managedGroups = MOCK_GROUPS;

  // ─── CARREGAR DADOS DO SUPABASE após login ───────────────────────────────────
 const loadUserData = useCallback(async (uid: string, role: UserRole, silent = false) => {
  // silent = atualização em segundo plano (sem a tela de "carregando")
  if (!silent) setIsLoadingData(true);
  console.log('[SwimPerformance] Carregando dados do Supabase...');

  try {
    // Competições da equipe (o banco só devolve as das equipes do usuário)
    setTeamCompetitions((await loadCompetitions()) ?? []);
    // Avaliações físicas (tabela athlete_records): o atleta recebe as dele, o técnico as da equipe
    const assessmentRows = await loadRecords<Omit<PhysicalAssessment, 'id' | 'athleteId' | 'date'>>('assessment');
    setAssessments((assessmentRows ?? []).map(r => ({ ...r.data, id: r.id, athleteId: r.athleteId, date: r.date } as PhysicalAssessment)));
    // Análises do Vídeo Lab (athlete_records); os vídeos ficam no Storage
    const videoRows = await loadRecords<Omit<BiomechanicsAnalysis, 'id' | 'athleteId' | 'date'>>('biomechanics');
    setBiomechanics((videoRows ?? []).map(r => ({ ...r.data, id: r.id, athleteId: r.athleteId, date: r.date } as BiomechanicsAnalysis)));

    if (role === 'Athlete') {
      // ── Atleta: carrega seus próprios dados ──
      const [savedMetrics, savedTimes, savedPbRecords] = await Promise.all([
        loadDailyLogs(), // diário: tabela daily_logs
        loadSwimTimes(),  // tempos: tabela swim_times
        loadPbRecords(),  // recordes: tabela athlete_records
      ]);

      setMetrics(savedMetrics ?? []);
      setTimes(savedTimes ?? []);
      setPbRecords(savedPbRecords ?? {});

    } else {
      // ── Treinador: carrega seus dados + dados dos atletas ──

      // Atletas de todas as equipes do técnico (tabelas teams e team_members)
      setManagedAthletes(athletesFromTeams(await loadCoachTeams(uid)));

      // Diários, tempos e recordes dos atletas da equipe (o banco só devolve os permitidos)
      setMetrics(await loadDailyLogs());
      setTimes(await loadSwimTimes());
      setPbRecords(await loadPbRecords());

    }
  } catch (e) {
    console.error('[SwimPerformance] Erro ao carregar dados:', e);
  } finally {
    if (!silent) setIsLoadingData(false);
    console.log('[SwimPerformance] Dados carregados!');
  }
}, []);

  // ─── SESSÃO (Supabase Auth) ───────────────────────────────────────────
  // Volta tudo ao estado inicial (usado ao sair, para o próximo usuário não ver dados de quem saiu)
  const resetUserState = useCallback(() => {
    setUserId('');
    setIsAuthenticated(false);
    setUserEmail('');
    setUserName('');
    setUserRole('Athlete');
    setUserPhoto(undefined);
    setUserClub('');
    setUserCategory('');
    setUserBirthDate('');
    setUserGender('M');
    setUserState('');
    setUserCountry('');
    setMetrics([]);
    setTimes([]);
    setPbRecords({});
    setTeamCompetitions([]);
    setAssessments([]);
    setBiomechanics([]);
    setManagedAthletes([]);
    setCurrentTab('log');
  }, []);

  // Carrega o perfil (tabela profiles) de quem acabou de entrar
  const applySession = useCallback(async (authUserId: string, email: string) => {
    const profile = await fetchProfile(authUserId);
    const role = roleFromDb(profile?.role);
    setUserId(authUserId);
    setUserEmail(email);
    setUserName(profile?.full_name || 'Usuário');
    setUserRole(role);
    setUserPhoto(profile?.avatar_url || undefined);
    setUserClub(profile?.club || '');
    setUserCategory(role === 'Coach' ? 'TREINADOR' : (profile?.category || '')); // correção do técnico (vazio = automática)
    setUserBirthDate(profile?.birth_date || '');
    setUserGender(profile?.gender || 'M');
    setUserState(profile?.state || '');
    setUserCountry(profile?.country || '');
    setIsAuthenticated(true);
    setCurrentTab(role === 'Coach' ? 'dashboard' : 'log');
    loadUserData(authUserId, role);
  }, [loadUserData]);

  // Escuta o Supabase: avisa ao abrir o site (sessão salva), ao entrar e ao sair
  useEffect(() => {
    let currentUserId: string | null = null;
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      // Link do e-mail "Esqueci a senha": antes de abrir o sistema, pede a senha nova
      if (_event === 'PASSWORD_RECOVERY') setIsRecovering(true);
      // A documentação recomenda não chamar o Supabase direto aqui dentro; por isso o setTimeout.
      setTimeout(async () => {
        setNeedsPrivacy(!!session?.user && !hasAcceptedPrivacy(session.user.user_metadata));
        if (session?.user) {
          if (session.user.id !== currentUserId) {
            currentUserId = session.user.id;
            await applySession(session.user.id, session.user.email || '');
          }
        } else {
          currentUserId = null;
          resetUserState();
        }
        setAuthChecked(true);
      }, 0);
    });
    return () => subscription.unsubscribe();
  }, [applySession, resetUserState]);

  const handleUpdateUser = (name: string, _email: string, photoUrl?: string, club?: string, _category?: string, birthDate?: string, gender?: 'M' | 'F', state?: string, country?: string) => {
    setUserName(name);
    setUserPhoto(photoUrl);
    setUserClub(club || '');
    setUserBirthDate(birthDate || '');
    setUserGender(gender || 'M');
    setUserState(state || '');
    setUserCountry(country || '');

    // Salva no Supabase (tabela profiles). O e-mail de acesso não muda por aqui.
    return updateProfile(userId, {
      full_name: name,
      avatar_url: photoUrl || null,
      club: club || null,
      birth_date: birthDate || null, // a categoria é calculada pela data (o atleta não muda)
      gender: gender || null,
      state: state || null,
      country: country || null,
    });
  };

  // Atualiza o quadro de recordes com tempos novos, sem alterar o objeto antigo
  const mergeBestTimes = (current: PbRecords, newTimes: SwimTime[]): PbRecords => {
    const updated: PbRecords = { ...current };
    newTimes.forEach(({ athleteId, event, course, time, seconds }) => {
      const targetAthleteId = athleteId || userId;
      const poolKey = course === Course.LCM ? '50m' : '25m';
      const athlete: Record<string, Record<string, string>> = { '25m': {}, '50m': {}, ...(updated[targetAthleteId] || {}) };
      const pool = { ...(athlete[poolKey] || {}) };
      const currentBestString = pool[event];
      const currentBestSeconds = (currentBestString && currentBestString !== '--:--.--') ? timeToSeconds(currentBestString) : Infinity;
      if (seconds > 0 && seconds < currentBestSeconds) { pool[event] = time; }
      updated[targetAthleteId] = { ...athlete, [poolKey]: pool };
    });
    return updated;
  };

  // Salva no banco o quadro de recordes só dos atletas que mudaram
  const persistPbChanges = async (before: PbRecords, after: PbRecords) => {
    const changed = Object.keys(after).filter(id => JSON.stringify(before[id]) !== JSON.stringify(after[id]));
    const errors = await Promise.all(changed.map(id => savePbRecords(id, after[id])));
    const firstError = errors.find(Boolean);
    if (firstError) toast(firstError, 'error');
  };

  // Grava tempos novos na tabela swim_times e atualiza os recordes
  const saveNewTimes = async (newTimes: SwimTime[]): Promise<SwimTime[]> => {
    const { saved, error } = await insertSwimTimes(newTimes, userId);
    if (error) { toast(error, 'error'); return []; }
    setTimes(prev => [...prev, ...saved]);
    const updatedPb = mergeBestTimes(pbRecords, saved);
    setPbRecords(updatedPb);
    persistPbChanges(pbRecords, updatedPb);
    return saved;
  };

  // Apaga tempos (usado ao tirar resultados de competição); os recordes já batidos continuam
  // Avaliação física: grava no banco e atualiza a tela
  const addAssessment = async (a: PhysicalAssessment): Promise<string | null> => {
    const { id, athleteId, date, ...data } = a;
    const newId = await addRecord('assessment', athleteId, date, data);
    if (!newId) return 'Não foi possível salvar a avaliação.';
    setAssessments(prev => [...prev, { ...a, id: newId }]);
    return null;
  };

  const removeAssessment = async (id: string): Promise<string | null> => {
    const problem = await deleteRecord(id);
    if (!problem) setAssessments(prev => prev.filter(x => x.id !== id));
    return problem;
  };

  // Vídeo Lab: análise criada, salva (desenhos e notas) ou apagada junto com o vídeo
  const createAnalysis = async (a: BiomechanicsAnalysis): Promise<string | null> => {
    const { id, athleteId, date, ...data } = a;
    const newId = await addRecord('biomechanics', athleteId, date, data);
    if (!newId) return 'O vídeo foi enviado, mas a análise não foi salva. Tente de novo.';
    setBiomechanics(prev => [...prev, { ...a, id: newId }]);
    return null;
  };

  const saveAnalysis = async (a: BiomechanicsAnalysis): Promise<string | null> => {
    const { id, athleteId, date, ...data } = a;
    const problem = await updateRecord(id, date, data);
    if (!problem) setBiomechanics(prev => prev.map(x => x.id === id ? a : x));
    return problem;
  };

  const removeAnalysis = async (a: BiomechanicsAnalysis): Promise<string | null> => {
    if (a.videoUrl.startsWith(VIDEO_PREFIX)) {
      const problem = await deleteVideo(a.videoUrl.slice(VIDEO_PREFIX.length));
      if (problem) return problem;
    }
    const problem = await deleteRecord(a.id);
    if (!problem) setBiomechanics(prev => prev.filter(x => x.id !== a.id));
    return problem;
  };

  const removeTimes = async (ids: string[]): Promise<string | null> => {
    const error = await deleteSwimTimes(ids);
    if (!error) setTimes(prev => prev.filter(t => !ids.includes(t.id)));
    return error;
  };

  // Competição editada: os tempos ligados mudaram de nome/data no banco
  const reloadCompetitionData = async () => {
    setTeamCompetitions((await loadCompetitions()) ?? []);
    setTimes(await loadSwimTimes());
  };

  const handleAddTime = (newTime: SwimTime) => { saveNewTimes([newTime]); };

  // A tela de Tempos devolve a lista inteira; aqui descobrimos o que foi apagado ou incluído
  const handleUpdateTimes = async (newList: SwimTime[]) => {
    const newIds = new Set(newList.map(t => t.id));
    const removedIds = times.filter(t => !newIds.has(t.id)).map(t => t.id);
    const oldIds = new Set(times.map(t => t.id));
    const added = newList.filter(t => !oldIds.has(t.id));
    if (removedIds.length > 0) {
      const error = await deleteSwimTimes(removedIds);
      if (error) { toast(error, 'error'); return; }
      setTimes(prev => prev.filter(t => !removedIds.includes(t.id)));
    }
    if (added.length > 0) await saveNewTimes(added);
  };

  // Edição manual do quadro de recordes (tela Recordes)
  const handleUpdatePbRecords = (newRecords: PbRecords) => {
    setPbRecords(newRecords);
    persistPbChanges(pbRecords, newRecords);
  };

  const handleLogout = async () => {
    await signOut(); // o onAuthStateChange limpa os dados da tela
  };

  // Salva o diário do dia na tabela daily_logs e atualiza a tela
  const handleAddMetric = async (metric: DailyMetric, part: DailyLogPart): Promise<string | null> => {
    const { saved, error } = await saveDailyLog(metric, userId, part);
    if (error || !saved) return error;
    const newMetric = saved;
    setMetrics(prev => {
      const index = prev.findIndex(m => m.athleteId === newMetric.athleteId && m.date === newMetric.date);
      if (index >= 0) {
        const updated = [...prev];
        updated[index] = newMetric;
        return updated;
      }
      return [...prev, newMetric];
    });
    return null;
  };

  // Lembrete: o atleta ainda não enviou o bem-estar de hoje (data no fuso do aparelho)
  const now = new Date();
  const todayKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  const diaryPending = userRole === 'Athlete' && !!userId && !isLoadingData &&
    !metrics.some(m => m.athleteId === userId && m.date === todayKey && m.wellbeingSubmittedAt);

  // Técnico: atualiza os dados sozinho (diários novos aparecem sem apertar F5)
  // ao voltar para a aba do site e a cada 2 minutos com a aba aberta.
  useEffect(() => {
    if (!isAuthenticated || userRole !== 'Coach' || !userId) return;
    const refresh = () => {
      if (document.visibilityState === 'visible') loadUserData(userId, 'Coach', true);
    };
    document.addEventListener('visibilitychange', refresh);
    const timer = window.setInterval(refresh, 2 * 60 * 1000);
    return () => {
      document.removeEventListener('visibilitychange', refresh);
      window.clearInterval(timer);
    };
  }, [isAuthenticated, userRole, userId, loadUserData]);

  useEffect(() => {
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, [currentTab]);

  const renderContent = () => {
    // Mostra loading enquanto busca dados do Supabase
    if (isLoadingData) {
      return (
        <div className="flex flex-col items-center justify-center h-96 gap-4">
          <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin" />
          <p className="text-slate-400 text-sm font-mono uppercase tracking-widest animate-pulse">
            Carregando seus dados...
          </p>
        </div>
      );
    }

    switch (currentTab) {
      case 'coach': return (
        <div className="space-y-8">
          <TeamManager coachId={userId} onAthletesChange={setManagedAthletes} />
          <CoachArea metrics={metrics} athletes={managedAthletes} coachId={userId} />
        </div>
      );
      case 'meet_records': return <Competitions competitions={teamCompetitions} userRole={userRole} userId={userId} onReload={reloadCompetitionData} onAddTimes={saveNewTimes} onRemoveTimes={removeTimes} />;
      case 'performance': return <Performance times={times} onUpdate={handleUpdateTimes} userRole={userRole} athletes={managedAthletes} groups={managedGroups} onSyncWithRecords={handleAddTime} currentUserId={userId} />;
      case 'training': return userRole === 'Coach' ? <TrainingPlanner coachId={userId} /> : <AthleteTraining athleteId={userId} mode="week" />;
      case 'evolution': return <Evolution isCoach={userRole === 'Coach'} userId={userId} athletes={managedAthletes} metrics={metrics} times={times} onOpenTimes={() => setCurrentTab('performance')} />;
      case 'monitoring': return <Monitoring metrics={metrics} userId={userId} athletes={managedAthletes} groups={managedGroups} userRole={userRole} />;
      case 'indices': return <Indices />;
      case 'calculator': return userRole === 'Athlete'
        ? <Calculator athleteAge={competitiveAge(userBirthDate, userCategory)} athleteGender={userGender} />
        : <Calculator />;
      case 'records': return <MyTimes data={pbRecords} onUpdate={handleUpdatePbRecords} userRole={userRole} athletes={managedAthletes} currentUserId={userId} forcedCategory={userCategory} onGlobalSync={handleAddTime} />;
      case 'strategy': return <StrategyComponent userRole={userRole} userId={userId} competitions={teamCompetitions} />;
      case 'log': return <DailyLog onAddLog={handleAddMetric} userId={userId} previousLogs={metrics.filter(m => m.athleteId === userId)} />;
      case 'assessments': return <Assessments userRole={userRole} assessments={assessments} athletes={managedAthletes} onAddAssessment={addAssessment} onDeleteAssessment={removeAssessment} currentUserId={userId} />;
      case 'biomechanics': return <Biomechanics userRole={userRole} analyses={biomechanics} athletes={managedAthletes} onCreateAnalysis={createAnalysis} onSaveAnalysis={saveAnalysis} onDeleteAnalysis={removeAnalysis} currentUserId={userId} />;
      case 'announcements': return <Announcements userRole={userRole} userId={userId} userName={userName} />;
      case 'profile': return <Profile user={{ id: userId, name: userName, email: userEmail, role: userRole, photoUrl: userPhoto, club: userClub, category: userCategory, birthDate: userBirthDate, gender: userGender, state: userState, country: userCountry }} onLogout={handleLogout} onUpdateUser={handleUpdateUser} onChangePassword={changePassword} />;
      case 'resources': return <Resources userRole={userRole} userId={userId} />;
      case 'dashboard': return <Dashboard metrics={metrics} userRole={userRole} userId={userId} athletes={managedAthletes} groups={managedGroups} competitions={competitions} />;
      default: return <DailyLog onAddLog={handleAddMetric} userId={userId} previousLogs={metrics.filter(m => m.athleteId === userId)} />;
    }
  };

  const navItems = userRole === 'Coach' ? [
    { id: 'dashboard', label: 'PAINEL', icon: LayoutDashboard },
    { id: 'coach', label: 'EQUIPE', icon: ClipboardList },
    { id: 'training', label: 'TREINO', icon: Layers },
    { id: 'monitoring', label: 'MONITORAMENTO', icon: Activity },
    { id: 'evolution', label: 'ATLETAS', icon: Users },
    { id: 'meet_records', label: 'COMPETIÇÕES', icon: Medal },
    { id: 'performance', label: 'TEMPOS', icon: Timer },
    { id: 'records', label: 'RECORDES', icon: Trophy },
  ] : [
    { id: 'log', label: 'DIÁRIO', icon: FilePenLine },
    { id: 'dashboard', label: 'PAINEL', icon: LayoutDashboard },
    { id: 'evolution', label: 'MINHA EVOLUÇÃO', icon: TrendingUp },
    { id: 'performance', label: 'TEMPOS', icon: Timer },
    { id: 'training', label: 'TREINO', icon: Layers },
    { id: 'records', label: 'RECORDES', icon: Trophy },
    { id: 'meet_records', label: 'COMPETIÇÕES', icon: Medal },
  ];

  const moreItems = [
    { id: 'indices', label: 'RADAR GERAL', icon: ListChecks },
    { id: 'calculator', label: 'SIMULADOR', icon: Target },
    { id: 'strategy', label: 'TÁTICA', icon: Trophy },
    { id: 'biomechanics', label: 'VÍDEO LAB', icon: Video },
    { id: 'assessments', label: 'TESTES', icon: ClipboardCheck },
    { id: 'resources', label: 'BIBLIOTECA', icon: BookOpen },
    { id: 'announcements', label: 'MURAL', icon: Megaphone },
    { id: 'profile', label: 'PERFIL', icon: UserCog },
  ];

  const SidebarItem: React.FC<{ item: any }> = ({ item }) => (
    <button
      onClick={() => { setCurrentTab(item.id); setIsMobileMenuOpen(false); }}
      className={`w-full flex items-center px-6 py-3 transition-all group ${
        currentTab === item.id
          ? 'bg-primary/10 text-primary border-r-4 border-primary'
          : 'text-slate-400 hover:text-white hover:bg-white/5'
      }`}
    >
      <item.icon size={18} className={`mr-3 ${currentTab === item.id ? 'text-primary' : 'text-slate-500 group-hover:text-primary'}`} />
      <span className="text-[12px] font-black uppercase italic tracking-widest">{item.label}</span>
      {item.id === 'log' && diaryPending && (
        <span className="ml-auto w-2.5 h-2.5 rounded-full bg-amber-400" title="Diário de hoje pendente" aria-label="Diário de hoje pendente" />
      )}
    </button>
  );

  return (
    <div className="min-h-screen bg-background text-slate-100 font-sans selection:bg-primary/30 overflow-hidden flex">
      <ToastHost />
      {!authChecked ? (
        <div className="flex w-full h-screen items-center justify-center">
          <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin" />
        </div>
      ) : !isAuthenticated ? (
        <AuthScreen />
      ) : isRecovering ? (
        <NewPasswordScreen onDone={() => setIsRecovering(false)} onCancel={() => { setIsRecovering(false); signOut(); }} />
      ) : needsPrivacy ? (
        <PrivacyConsentScreen onDecline={() => signOut()} />
      ) : (
        <div className="flex w-full h-screen">
          <aside className="hidden lg:flex flex-col w-64 bg-surface border-r border-white/5 h-full z-40">
            <div className="p-8 border-b border-white/5">
              <div className="flex items-center gap-3">
                <LogoMark size={44} />
                <div>
                  <h1 className="text-lg font-black italic tracking-tighter uppercase leading-[0.95]">Swim<br />Performance</h1>
                </div>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto py-6">
              <div className="px-6 mb-2">
                <p className="text-[12px] font-black text-slate-500 uppercase tracking-[0.2em] italic mb-4">Principais</p>
              </div>
              <nav className="space-y-1">
                {navItems.map((item) => <SidebarItem key={item.id} item={item} />)}
              </nav>

              <div className="px-6 mt-8 mb-2 border-t border-white/5 pt-6">
                <p className="text-[12px] font-black text-slate-500 uppercase tracking-[0.2em] italic mb-4">Ferramentas</p>
              </div>
              <nav className="space-y-1">
                {moreItems.map((item) => <SidebarItem key={item.id} item={item} />)}
              </nav>
            </div>

            <div className="p-4 border-t border-white/5 bg-black/20">
              <div className="flex items-center gap-3 p-2">
                <div className="w-10 h-10 rounded-xl overflow-hidden border border-white/10">
                  {userPhoto
                    ? <img src={userPhoto} className="w-full h-full object-cover" alt="" />
                    : <div className="w-full h-full bg-slate-800 flex items-center justify-center text-primary font-black italic">{userName.charAt(0)}</div>
                  }
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-[12px] font-black text-white italic uppercase truncate">{userName}</p>
                  <p className="text-[12px] font-mono text-primary uppercase">{userRole === 'Coach' ? 'Técnico' : 'Atleta'}</p>
                </div>
                <button onClick={handleLogout} className="p-2 text-slate-600 hover:text-danger"><LogOut size={16} /></button>
              </div>
            </div>
          </aside>

          <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
            <header className="lg:hidden h-16 bg-surface border-b border-white/5 flex items-center justify-between px-6 relative z-[70]">
              <div className="flex items-center gap-3">
                <LogoMark size={32} />
                <h1 className="text-lg font-black italic tracking-tighter uppercase">Swim Performance</h1>
              </div>
              <button onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)} aria-label={isMobileMenuOpen ? "Fechar menu" : "Abrir menu"} className="p-2 text-slate-400">
                {isMobileMenuOpen ? <X size={24} /> : <Menu size={24} />}
              </button>
            </header>

            {isMobileMenuOpen && (
              <div className="lg:hidden fixed inset-0 z-[60] bg-slate-950/95 backdrop-blur-md pt-20 px-6 animate-in slide-in-from-top-full duration-300">
                <div className="grid grid-cols-1 gap-1 overflow-y-auto max-h-[80vh]">
                  {[...navItems, ...moreItems].map((item) => <SidebarItem key={item.id} item={item} />)}
                  <button onClick={handleLogout} className="flex items-center p-4 rounded-2xl text-xs font-black uppercase italic text-danger bg-danger/10 mt-4">
                    <LogOut size={20} className="mr-4" /> Sair da conta
                  </button>
                </div>
              </div>
            )}

            <main ref={scrollContainerRef} className="flex-1 overflow-y-auto bg-[url('https://www.transparenttextures.com/patterns/carbon-fibre.png')] p-3 sm:p-6 lg:p-12 relative">
              <div className="max-w-7xl mx-auto pb-20 min-h-full">
                {userRole === 'Athlete' && !isLoadingData && !userBirthDate && currentTab !== 'profile' && (
                  <div role="status" className="mb-6 flex flex-col sm:flex-row sm:items-center gap-3 p-4 rounded-2xl border border-sky-400/30 bg-sky-400/10">
                    <UserCog size={20} className="text-sky-300 shrink-0" />
                    <p className="text-sm text-sky-100 flex-1">
                      <strong className="text-sky-300">Complete seu perfil.</strong>{' '}
                      Informe sua data de nascimento: é por ela que o site calcula a sua categoria e os índices.
                    </p>
                    <button
                      type="button"
                      onClick={() => setCurrentTab('profile')}
                      className="px-4 py-2 rounded-xl bg-sky-400 text-slate-900 text-[12px] font-black uppercase italic tracking-widest hover:bg-sky-300 transition-colors"
                    >
                      Ir para o perfil
                    </button>
                  </div>
                )}
                {diaryPending && currentTab !== 'log' && (
                  <div role="status" className="mb-6 flex flex-col sm:flex-row sm:items-center gap-3 p-4 rounded-2xl border border-amber-400/30 bg-amber-400/10">
                    <FilePenLine size={20} className="text-amber-300 shrink-0" />
                    <p className="text-sm text-amber-100 flex-1">
                      <strong className="text-amber-300">Você ainda não preencheu o diário de hoje.</strong>{' '}
                      Preencha antes do treino: o técnico usa as suas respostas para ajustar a carga.
                    </p>
                    <button
                      type="button"
                      onClick={() => setCurrentTab('log')}
                      className="px-4 py-2 rounded-xl bg-amber-400 text-slate-900 text-[12px] font-black uppercase italic tracking-widest hover:bg-amber-300 transition-colors"
                    >
                      Preencher agora
                    </button>
                  </div>
                )}
                {renderContent()}
              </div>
            </main>
          </div>
        </div>
      )}
    </div>
  );
};

export default App;