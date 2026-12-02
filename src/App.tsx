import React, { useState, useEffect, useRef, useCallback } from 'react';
import { MOCK_METRICS, MOCK_TIMES, MOCK_BODY, MOCK_COMPETITIONS, MOCK_STRATEGIES, MOCK_PLANS, MOCK_ATHLETE_PROFILES, MOCK_GROUPS, MOCK_WORKOUT_TYPES, MOCK_ASSESSMENTS, MOCK_BIOMECHANICS, MOCK_RESOURCES, timeToSeconds } from '../constants';
import { DailyMetric, UserRole, SwimTime, BodyComposition, WorkoutPlan, PlannedSession, AthleteProfile, Group, WorkoutDefinition, Competition, Strategy, PhysicalAssessment, BiomechanicsAnalysis, MeetRecord, Resource, Course, GymLog } from '../types';
import Dashboard from './components/Dashboard';
import DailyLog from './components/DailyLog';
import Performance from './components/Performance';
import Monitoring from './components/Health';
import StrategyComponent from './components/Strategy';
import TrainingHub from './components/TrainingHub';
import Indices from './components/Indices';
import Calculator from './components/Calculator';
import MyTimes from './components/MyTimes';
import Announcements from './components/Announcements';
import AuthScreen from './components/AuthScreen';
import TeamManager from './components/TeamManager';
import TrainingPlanner from './components/TrainingPlanner';
import Profile from './components/Profile';
import CoachArea from './components/CoachArea';
import Resources from './components/Resources';
import Planning from './components/Planning';
import CoachRegistrations from './components/CoachRegistrations';
import Assessments from './components/Assessments';
import Biomechanics from './components/Biomechanics';
import MeetRecords from './components/MeetRecords';
import {
  saveToSupabase,
  loadFromSupabase,
  debouncedSave,
  loadAthletesByCoach,
  loadAllAthletesData,
  supabase,
} from './supabaseSync';
import { fetchProfile, updateProfile, changePassword, signOut, roleFromDb } from './auth';
import { loadDailyLogs, saveDailyLog, DailyLogPart } from './data/dailyLogs';
import { loadCoachTeams, athletesFromTeams } from './data/teams';
import { loadSwimTimes, insertSwimTimes, deleteSwimTimes, loadPbRecords, savePbRecords, PbRecords } from './data/swimTimes';
import { LayoutDashboard, FilePenLine, Timer, Activity, Trophy, Dumbbell, ListChecks, Clock, Megaphone, LogOut, UserCog, ClipboardList, BookOpen, Menu, X, CalendarRange, Settings, Layers, ClipboardCheck, Video, Waves, Medal, Target, Anchor } from 'lucide-react';

// ─── Coleções sincronizadas com Supabase ─────────────────────────────────────
// Cada string é o nome da "collection" na tabela data_store
const COLLECTIONS = {
  METRICS: 'metrics',
  TIMES: 'times',
  PB_RECORDS: 'pbRecords',
  MEET_RECORDS: 'meetRecords',
  BODY: 'body',
  GYM_PLANS: 'gymPlans',
  GYM_LOGS: 'gymLogs',
  PLANS: 'plans',
  COMPETITIONS: 'competitions',
  STRATEGIES: 'strategies',
  ASSESSMENTS: 'assessments',
  BIOMECHANICS: 'biomechanics',
  MANAGED_ATHLETES: 'managedAthletes',
  MANAGED_GROUPS: 'managedGroups',
  MANAGED_WORKOUTS: 'managedWorkouts',
  RESOURCES: 'resources',
};

const App: React.FC = () => {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [authChecked, setAuthChecked] = useState(false); // já sabemos se há alguém logado?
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
  const [coachEmail, setCoachEmail] = useState<string | undefined>(undefined);

  const [currentTab, setCurrentTab] = useState('performance');
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  // ─── DATA STATE ─────────────────────────────────────────────────────────────
  const [metrics, setMetrics] = useState<DailyMetric[]>([]);
  const [times, setTimes] = useState<SwimTime[]>([]);
  const [pbRecords, setPbRecords] = useState<Record<string, Record<string, Record<string, string>>>>({});
  const [meetRecords, setMeetRecords] = useState<MeetRecord[]>([]);
  const [resources, setResources] = useState<Resource[]>(MOCK_RESOURCES);
  const [bodyData, setBodyData] = useState<BodyComposition[]>([]);
  const [gymPlans, setGymPlans] = useState<WorkoutPlan[]>([]);
  const [gymLogs, setGymLogs] = useState<GymLog[]>([]);
  const [competitions, setCompetitions] = useState<Competition[]>(MOCK_COMPETITIONS);
  const [strategies, setStrategies] = useState<Strategy[]>(MOCK_STRATEGIES);
  const [assessments, setAssessments] = useState<PhysicalAssessment[]>([]);
  const [biomechanics, setBiomechanics] = useState<BiomechanicsAnalysis[]>([]);
  const [plannedSessions, setPlannedSessions] = useState<PlannedSession[]>([]);
  const [managedAthletes, setManagedAthletes] = useState<AthleteProfile[]>(MOCK_ATHLETE_PROFILES);
  const [managedGroups, setManagedGroups] = useState<Group[]>(MOCK_GROUPS);
  const [managedWorkouts, setManagedWorkouts] = useState<WorkoutDefinition[]>(MOCK_WORKOUT_TYPES);

  // ─── CARREGAR DADOS DO SUPABASE após login ───────────────────────────────────
 const loadUserData = useCallback(async (uid: string, role: UserRole, coachMail?: string) => {
  setIsLoadingData(true);
  console.log('[EliteSwim] Carregando dados do Supabase...');

  try {
    if (role === 'Athlete') {
      // ── Atleta: carrega seus próprios dados ──
      const [
        savedMetrics,
        savedTimes,
        savedPbRecords,
        savedMeetRecords,
        savedBody,
        savedGymPlans,
        savedGymLogs,
        savedPlans,
      ] = await Promise.all([
        loadDailyLogs(), // diário: tabela daily_logs
        loadSwimTimes(),  // tempos: tabela swim_times
        loadPbRecords(),  // recordes: tabela athlete_records
        loadFromSupabase(uid, COLLECTIONS.MEET_RECORDS),
        loadFromSupabase(uid, COLLECTIONS.BODY),
        loadFromSupabase(uid, COLLECTIONS.GYM_PLANS),
        loadFromSupabase(uid, COLLECTIONS.GYM_LOGS),
        loadFromSupabase(uid, COLLECTIONS.PLANS),
      ]);

      if (savedMetrics) setMetrics(savedMetrics); else setMetrics(MOCK_METRICS);
      if (savedTimes) setTimes(savedTimes); else setTimes(MOCK_TIMES);
      if (savedPbRecords) setPbRecords(savedPbRecords); else setPbRecords({});
      if (savedMeetRecords) setMeetRecords(savedMeetRecords); else setMeetRecords([]);
      if (savedBody) setBodyData(savedBody); else setBodyData(MOCK_BODY);
      if (savedGymPlans) setGymPlans(savedGymPlans); else setGymPlans([]);
      if (savedGymLogs) setGymLogs(savedGymLogs); else setGymLogs([]);
      if (savedPlans) setPlannedSessions(savedPlans); else setPlannedSessions(MOCK_PLANS);

      // ── AGORA: Se tem coach, carrega dados DO COACH ──
      if (coachMail) {
        // Constrói o UID do coach a partir do e-mail
        const coachId = 'coach_' + coachMail.toLowerCase().replace(/[.@]/g, '_');

        console.log(`[EliteSwim] Carregando dados do coach: ${coachId}`);

        const [
          coachCompetitions,
          coachStrategies,
          coachAssessments,
          coachBiomechanics,
          coachResources,
        ] = await Promise.all([
          loadFromSupabase(coachId, COLLECTIONS.COMPETITIONS),
          loadFromSupabase(coachId, COLLECTIONS.STRATEGIES),
          loadFromSupabase(coachId, COLLECTIONS.ASSESSMENTS),
          loadFromSupabase(coachId, COLLECTIONS.BIOMECHANICS),
          loadFromSupabase(coachId, COLLECTIONS.RESOURCES),
        ]);

        if (coachCompetitions) setCompetitions(coachCompetitions);
        if (coachStrategies) setStrategies(coachStrategies);
        if (coachAssessments) setAssessments(coachAssessments);
        if (coachBiomechanics) setBiomechanics(coachBiomechanics);
        if (coachResources) setResources(coachResources);
      }

    } else {
      // ── Treinador: carrega seus dados + dados dos atletas ──
      const [
        savedCompetitions,
        savedStrategies,
        savedGroups,
        savedWorkouts,
        savedResources,
        savedPlans,
        savedMeetRecords,
      ] = await Promise.all([
        loadFromSupabase(uid, COLLECTIONS.COMPETITIONS),
        loadFromSupabase(uid, COLLECTIONS.STRATEGIES),
        loadFromSupabase(uid, COLLECTIONS.MANAGED_GROUPS),
        loadFromSupabase(uid, COLLECTIONS.MANAGED_WORKOUTS),
        loadFromSupabase(uid, COLLECTIONS.RESOURCES),
        loadFromSupabase(uid, COLLECTIONS.PLANS),
        loadFromSupabase(uid, COLLECTIONS.MEET_RECORDS),
      ]);

      if (savedCompetitions) setCompetitions(savedCompetitions);
      if (savedStrategies) setStrategies(savedStrategies);
      if (savedGroups) setManagedGroups(savedGroups);
      if (savedWorkouts) setManagedWorkouts(savedWorkouts);
      if (savedResources) setResources(savedResources);
      if (savedPlans) setPlannedSessions(savedPlans);
      if (savedMeetRecords) setMeetRecords(savedMeetRecords);

      // Atletas de todas as equipes do técnico (tabelas teams e team_members)
      setManagedAthletes(athletesFromTeams(await loadCoachTeams(uid)));

      // Diários, tempos e recordes dos atletas da equipe (o banco só devolve os permitidos)
      setMetrics(await loadDailyLogs());
      setTimes(await loadSwimTimes());
      setPbRecords(await loadPbRecords());

      // Busca atletas vinculados ao treinador pelo email
      const athleteProfiles = await loadAthletesByCoach(coachMail || '');
      console.log(`[EliteSwim] Atletas encontrados: ${athleteProfiles.length}`);

      if (athleteProfiles.length > 0) {
        // Monta lista de AthleteProfile para o treinador
        const athleteList: AthleteProfile[] = athleteProfiles.map((p: any) => ({
          id: p.id,
          name: p.name,
          email: p.email,
          coachEmail: p.coachEmail,
          groupId: p.category || 'Geral',
          birthDate: p.birthDate || '',
          gender: p.gender || 'M',
          photoUrl: p.photoUrl,
          active: true,
        }));
        setManagedAthletes(prev => {
          // Merge: mantém atletas mock + adiciona/atualiza atletas reais
          const ids = new Set(athleteList.map(a => a.id));
          const filtered = prev.filter(a => !ids.has(a.id));
          return [...filtered, ...athleteList];
        });

        // Carrega métricas e tempos de todos os atletas
        const athleteIds = athleteProfiles.map((p: any) => p.id);
        const [allMetrics, allTimes, allPbRows, allAssessments, allBiomechanics, allBody] = await Promise.all([
          loadAllAthletesData(athleteIds, COLLECTIONS.METRICS),
          loadAllAthletesData(athleteIds, COLLECTIONS.TIMES),
          Promise.all(athleteIds.map((id: string) => loadFromSupabase(id, COLLECTIONS.PB_RECORDS).then((d: any) => ({ id, data: d })))),
          loadAllAthletesData(athleteIds, COLLECTIONS.ASSESSMENTS),
          loadAllAthletesData(athleteIds, COLLECTIONS.BIOMECHANICS),
          loadAllAthletesData(athleteIds, COLLECTIONS.BODY),
        ]);

        if (allMetrics.length > 0) setMetrics(allMetrics);
        if (allTimes.length > 0) setTimes(allTimes);
        if (allAssessments.length > 0) setAssessments(allAssessments);
        if (allBiomechanics.length > 0) setBiomechanics(allBiomechanics);
        if (allBody.length > 0) setBodyData(allBody);

        // Merge pbRecords de todos os atletas
        const mergedPb: Record<string, Record<string, Record<string, string>>> = {};
        (allPbRows as { id: string; data: any }[]).forEach(({ id, data }) => {
          if (data) mergedPb[id] = data;
        });
        if (Object.keys(mergedPb).length > 0) setPbRecords(mergedPb);
      }
    }
  } catch (e) {
    console.error('[EliteSwim] Erro ao carregar dados:', e);
  } finally {
    setIsLoadingData(false);
    console.log('[EliteSwim] Dados carregados!');
  }
}, []);

  // ─── AUTO-SAVE: persiste mudanças no Supabase ────────────────────────────────
  // Atleta salva com seu próprio userId
  // Treinador salva dados compartilhados com seu userId
  useEffect(() => {
    if (!userId) return;
    debouncedSave(userId, COLLECTIONS.MEET_RECORDS, meetRecords);
  }, [meetRecords, userId]);

  useEffect(() => {
    if (!userId) return;
    debouncedSave(userId, COLLECTIONS.BODY, bodyData);
  }, [bodyData, userId]);

  useEffect(() => {
    if (!userId) return;
    debouncedSave(userId, COLLECTIONS.GYM_PLANS, gymPlans);
  }, [gymPlans, userId]);

  useEffect(() => {
    if (!userId) return;
    debouncedSave(userId, COLLECTIONS.GYM_LOGS, gymLogs);
  }, [gymLogs, userId]);

  useEffect(() => {
    if (!userId) return;
    debouncedSave(userId, COLLECTIONS.PLANS, plannedSessions);
  }, [plannedSessions, userId]);

  useEffect(() => {
    if (!userId) return;
    debouncedSave(userId, COLLECTIONS.COMPETITIONS, competitions);
  }, [competitions, userId]);

  useEffect(() => {
    if (!userId) return;
    debouncedSave(userId, COLLECTIONS.STRATEGIES, strategies);
  }, [strategies, userId]);

  useEffect(() => {
    if (!userId) return;
    debouncedSave(userId, COLLECTIONS.ASSESSMENTS, assessments);
  }, [assessments, userId]);

  useEffect(() => {
    if (!userId) return;
    debouncedSave(userId, COLLECTIONS.BIOMECHANICS, biomechanics);
  }, [biomechanics, userId]);

  useEffect(() => {
    if (!userId || userRole !== 'Coach') return;
    debouncedSave(userId, COLLECTIONS.MANAGED_GROUPS, managedGroups);
  }, [managedGroups, userId, userRole]);

  useEffect(() => {
    if (!userId || userRole !== 'Coach') return;
    debouncedSave(userId, COLLECTIONS.MANAGED_WORKOUTS, managedWorkouts);
  }, [managedWorkouts, userId, userRole]);

  useEffect(() => {
    if (!userId || userRole !== 'Coach') return;
    debouncedSave(userId, COLLECTIONS.RESOURCES, resources);
  }, [resources, userId, userRole]);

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
    setCoachEmail(undefined);
    setMetrics([]);
    setTimes([]);
    setPbRecords({});
    setMeetRecords([]);
    setResources(MOCK_RESOURCES);
    setBodyData([]);
    setGymPlans([]);
    setGymLogs([]);
    setCompetitions(MOCK_COMPETITIONS);
    setStrategies(MOCK_STRATEGIES);
    setAssessments([]);
    setBiomechanics([]);
    setPlannedSessions([]);
    setManagedAthletes(MOCK_ATHLETE_PROFILES);
    setManagedGroups(MOCK_GROUPS);
    setManagedWorkouts(MOCK_WORKOUT_TYPES);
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
    setUserCategory(profile?.category || (role === 'Coach' ? 'TREINADOR' : ''));
    setUserBirthDate(profile?.birth_date || '');
    setUserGender(profile?.gender || 'M');
    setUserState(profile?.state || '');
    setUserCountry(profile?.country || '');
    setIsAuthenticated(true);
    setCurrentTab(role === 'Coach' ? 'dashboard' : 'log');
    loadUserData(authUserId, role, undefined);
  }, [loadUserData]);

  // Escuta o Supabase: avisa ao abrir o site (sessão salva), ao entrar e ao sair
  useEffect(() => {
    let currentUserId: string | null = null;
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      // A documentação recomenda não chamar o Supabase direto aqui dentro; por isso o setTimeout.
      setTimeout(async () => {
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

  const handleUpdateUser = (name: string, _email: string, photoUrl?: string, coachEmailInput?: string, club?: string, category?: string, birthDate?: string, gender?: 'M' | 'F', state?: string, country?: string) => {
    setUserName(name);
    setUserPhoto(photoUrl);
    setUserClub(club || '');
    setUserCategory(category || '');
    setUserBirthDate(birthDate || '');
    setUserGender(gender || 'M');
    setUserState(state || '');
    setUserCountry(country || '');
    setCoachEmail(coachEmailInput);

    // Salva no Supabase (tabela profiles). O e-mail de acesso não muda por aqui.
    updateProfile(userId, {
      full_name: name,
      avatar_url: photoUrl || null,
      club: club || null,
      category: category || null,
      birth_date: birthDate || null,
      gender: gender || null,
      state: state || null,
      country: country || null,
    });

    if (userRole === 'Athlete') {
      const athleteIdx = managedAthletes.findIndex(a => a.id === userId);
      const updatedAthlete: AthleteProfile = {
        id: userId, name, email: userEmail,
        coachEmail: coachEmailInput,
        groupId: category || 'Geral',
        birthDate: birthDate || '',
        gender: gender || 'M',
        photoUrl,
        active: true,
      };
      if (athleteIdx >= 0) {
        const newManaged = [...managedAthletes];
        newManaged[athleteIdx] = updatedAthlete;
        setManagedAthletes(newManaged);
      } else {
        setManagedAthletes([...managedAthletes, updatedAthlete]);
      }
    }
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
    if (firstError) alert(firstError);
  };

  // Grava tempos novos na tabela swim_times e atualiza os recordes
  const saveNewTimes = async (newTimes: SwimTime[]) => {
    const { saved, error } = await insertSwimTimes(newTimes, userId);
    if (error) { alert(error); return; }
    setTimes(prev => [...prev, ...saved]);
    const updatedPb = mergeBestTimes(pbRecords, saved);
    setPbRecords(updatedPb);
    persistPbChanges(pbRecords, updatedPb);
  };

  const handleAddTime = (newTime: SwimTime) => { saveNewTimes([newTime]); };

  const syncCompetitionTimes = (newMeetTimes: SwimTime[]) => { saveNewTimes(newMeetTimes); };

  // A tela de Tempos devolve a lista inteira; aqui descobrimos o que foi apagado ou incluído
  const handleUpdateTimes = async (newList: SwimTime[]) => {
    const newIds = new Set(newList.map(t => t.id));
    const removedIds = times.filter(t => !newIds.has(t.id)).map(t => t.id);
    const oldIds = new Set(times.map(t => t.id));
    const added = newList.filter(t => !oldIds.has(t.id));
    if (removedIds.length > 0) {
      const error = await deleteSwimTimes(removedIds);
      if (error) { alert(error); return; }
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

  const handleSimulateAthleteView = (athleteId: string) => {
    const athlete = managedAthletes.find(a => a.id === athleteId);
    if (athlete) {
      setUserRole('Athlete');
      setUserId(athlete.id);
      setUserName(athlete.name);
      setUserEmail(athlete.email || '');
      setUserCategory(athlete.groupId.toUpperCase());
      setCoachEmail(athlete.coachEmail);
      setCurrentTab('training');
    }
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
            Sincronizando dados...
          </p>
        </div>
      );
    }

    switch (currentTab) {
      case 'coach': return (
        <div className="space-y-8">
          <TeamManager coachId={userId} onAthletesChange={setManagedAthletes} />
          <CoachArea metrics={metrics} athletes={managedAthletes} />
        </div>
      );
      case 'meet_records': return <MeetRecords records={meetRecords} athletes={managedAthletes} groups={managedGroups} onUpdateRecords={setMeetRecords} onSyncTimes={syncCompetitionTimes} userRole={userRole} />;
      case 'performance': return <Performance times={times} onUpdate={handleUpdateTimes} userRole={userRole} athletes={managedAthletes} groups={managedGroups} onSyncWithRecords={handleAddTime} currentUserId={userId} />;
      case 'training': return userRole === 'Coach' ? <TrainingPlanner coachId={userId} /> : <TrainingHub userRole={userRole} plans={plannedSessions} gymPlans={gymPlans} onUpdateGymPlans={setGymPlans} gymLogs={gymLogs} onUpdateGymLogs={setGymLogs} onUpdatePlans={setPlannedSessions} preventives={[]} onUpdatePreventives={() => {}} athletes={managedAthletes} groups={managedGroups} currentUserId={userId} onSimulateAthleteView={handleSimulateAthleteView} />;
      case 'monitoring': return <Monitoring data={bodyData} metrics={metrics} plannedSessions={plannedSessions} athletes={managedAthletes} groups={managedGroups} onUpdate={setBodyData} userRole={userRole} />;
      case 'indices': return <Indices />;
      case 'calculator': return <Calculator />;
      case 'records': return <MyTimes data={pbRecords} onUpdate={handleUpdatePbRecords} userRole={userRole} athletes={managedAthletes} currentUserId={userId} forcedCategory={userCategory} onGlobalSync={handleAddTime} />;
      case 'strategy': return <StrategyComponent competitions={competitions} strategies={strategies} onUpdateCompetitions={setCompetitions} onUpdateStrategies={setStrategies} userRole={userRole} currentUserId={userId} />;
      case 'log': return <DailyLog onAddLog={handleAddMetric} userId={userId} previousLogs={metrics.filter(m => m.athleteId === userId)} />;
      case 'registrations': return <CoachRegistrations athletes={managedAthletes} groups={managedGroups} workoutTypes={managedWorkouts} onUpdateAthletes={setManagedAthletes} onUpdateGroups={setManagedGroups} onUpdateWorkoutTypes={setManagedWorkouts} />;
      case 'assessments': return <Assessments userRole={userRole} assessments={assessments} athletes={managedAthletes} onUpdateAssessments={setAssessments} currentUserId={userId} />;
      case 'biomechanics': return <Biomechanics userRole={userRole} analyses={biomechanics} athletes={managedAthletes} onUpdateAnalyses={setBiomechanics} onDeleteAnalysis={(id) => setBiomechanics(prev => prev.filter(b => b.id !== id))} currentUserId={userId} />;
      case 'announcements': return <Announcements userRole={userRole} userName={userName} />;
      case 'planning': return <Planning plans={plannedSessions} metrics={metrics} onUpdatePlans={setPlannedSessions} userRole={userRole} onNavigate={setCurrentTab} />;
      case 'profile': return <Profile user={{ id: userId, name: userName, email: userEmail, role: userRole, photoUrl: userPhoto, club: userClub, category: userCategory, birthDate: userBirthDate, gender: userGender, state: userState, country: userCountry, coachEmail: coachEmail }} onLogout={handleLogout} onUpdateUser={handleUpdateUser} onChangePassword={changePassword} />;
      case 'resources': return <Resources resources={resources} onUpdateResources={setResources} userRole={userRole} />;
      case 'dashboard': return <Dashboard metrics={metrics} userRole={userRole} athletes={managedAthletes} groups={managedGroups} competitions={competitions} />;
      default: return <DailyLog onAddLog={handleAddMetric} userId={userId} previousLogs={metrics.filter(m => m.athleteId === userId)} />;
    }
  };

  const navItems = userRole === 'Coach' ? [
    { id: 'dashboard', label: 'PAINEL', icon: LayoutDashboard },
    { id: 'coach', label: 'EQUIPE', icon: ClipboardList },
    { id: 'training', label: 'TREINO', icon: Layers },
    { id: 'planning', label: 'PLANEJAMENTO', icon: CalendarRange },
    { id: 'monitoring', label: 'MONITORAMENTO', icon: Activity },
    { id: 'meet_records', label: 'COMPETIÇÕES', icon: Medal },
    { id: 'performance', label: 'TEMPOS', icon: Timer },
    { id: 'records', label: 'RECORDES', icon: Trophy },
    { id: 'registrations', label: 'CADASTROS', icon: Settings },
  ] : [
    { id: 'log', label: 'DIÁRIO', icon: FilePenLine },
    { id: 'performance', label: 'TEMPOS', icon: Timer },
    { id: 'training', label: 'TREINO', icon: Layers },
    { id: 'records', label: 'RECORDES', icon: Trophy },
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
      <span className="text-[11px] font-black uppercase italic tracking-widest">{item.label}</span>
    </button>
  );

  return (
    <div className="min-h-screen bg-background text-slate-100 font-sans selection:bg-primary/30 overflow-hidden flex">
      {!authChecked ? (
        <div className="flex w-full h-screen items-center justify-center">
          <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin" />
        </div>
      ) : !isAuthenticated ? (
        <AuthScreen />
      ) : (
        <div className="flex w-full h-screen">
          <aside className="hidden lg:flex flex-col w-64 bg-surface border-r border-white/5 h-full z-40">
            <div className="p-8 border-b border-white/5">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-primary rounded-xl flex items-center justify-center shadow-[0_0_15px_rgba(14,165,233,0.3)] rotate-3">
                  <Waves className="text-white" size={20} />
                </div>
                <div>
                  <h1 className="text-xl font-black italic tracking-tighter uppercase leading-none">EliteSwim</h1>
                  <p className="text-[8px] font-mono text-slate-500 uppercase tracking-widest mt-1">High Performance</p>
                </div>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto py-6">
              <div className="px-6 mb-2">
                <p className="text-[8px] font-black text-slate-500 uppercase tracking-[0.2em] italic mb-4">Principais</p>
              </div>
              <nav className="space-y-1">
                {navItems.map((item) => <SidebarItem key={item.id} item={item} />)}
              </nav>

              <div className="px-6 mt-8 mb-2 border-t border-white/5 pt-6">
                <p className="text-[8px] font-black text-slate-500 uppercase tracking-[0.2em] italic mb-4">Ferramentas</p>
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
                  <p className="text-[10px] font-black text-white italic uppercase truncate">{userName}</p>
                  <p className="text-[8px] font-mono text-primary uppercase">{userRole}</p>
                </div>
                <button onClick={handleLogout} className="p-2 text-slate-600 hover:text-danger"><LogOut size={16} /></button>
              </div>
            </div>
          </aside>

          <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
            <header className="lg:hidden h-16 bg-surface border-b border-white/5 flex items-center justify-between px-6 z-50">
              <div className="flex items-center gap-3">
                <Waves className="text-primary" size={24} />
                <h1 className="text-lg font-black italic tracking-tighter uppercase">EliteSwim</h1>
              </div>
              <button onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)} className="p-2 text-slate-400">
                {isMobileMenuOpen ? <X size={24} /> : <Menu size={24} />}
              </button>
            </header>

            {isMobileMenuOpen && (
              <div className="lg:hidden fixed inset-0 z-[60] bg-slate-950/95 backdrop-blur-md pt-20 px-6 animate-in slide-in-from-top-full duration-300">
                <div className="grid grid-cols-1 gap-1 overflow-y-auto max-h-[80vh]">
                  {[...navItems, ...moreItems].map((item) => <SidebarItem key={item.id} item={item} />)}
                  <button onClick={handleLogout} className="flex items-center p-4 rounded-2xl text-xs font-black uppercase italic text-danger bg-danger/10 mt-4">
                    <LogOut size={20} className="mr-4" /> Encerrar Sessão
                  </button>
                </div>
              </div>
            )}

            <main ref={scrollContainerRef} className="flex-1 overflow-y-auto bg-[url('https://www.transparenttextures.com/patterns/carbon-fibre.png')] p-6 lg:p-12 relative">
              <div className="max-w-7xl mx-auto pb-20 min-h-full">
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