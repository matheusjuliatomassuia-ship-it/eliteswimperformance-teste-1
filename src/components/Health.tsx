
import React, { useState, useMemo, useEffect } from 'react';
import {
  loadPlans, loadFeedback, loadAthleteContext, sessionsOn, sessionLoad, plannedLoad, toDateStr, addDays, todayStr,
  TrainingPlan, SessionFeedback, AthleteContext,
} from '../data/trainingPlans';
import { loadCoachTeams, CoachTeam } from '../data/teams';
import { DailyMetric, AthleteProfile, Group } from '../../types';
import { ResponsiveContainer, XAxis, YAxis, Tooltip, Legend, CartesianGrid, ComposedChart, Bar, Line } from 'recharts';
import { Activity, BarChart2, TrendingUp, Moon, Zap, Brain, Smile, Droplets, Flame, ShieldAlert, Filter, User, Calendar, Table as TableIcon, ClipboardCheck, HeartPulse, Users, LayoutGrid, Layers, ChevronDown, Battery, Maximize2, X, BarChart3, MessageSquare } from 'lucide-react';
import { URINE_COLORS, categoryName } from '../../constants';
import { weeklyLoad, ACWR_LABEL, ACWR_COLOR, MONOTONY_HIGH, MONOTONY_MAX } from '../utils/weeklyLoad';

interface MonitoringProps {
  metrics: DailyMetric[];
  userId: string;
  userRole?: string;
  athletes?: AthleteProfile[];
  groups?: Group[];
}

const PERIOD_OPTIONS = [
  { label: 'Últimos 7 dias', value: 7 },
  { label: 'Últimos 14 dias', value: 14 },
  { label: 'Últimos 30 dias', value: 30 },
  { label: 'Últimos 60 dias', value: 60 },
  { label: 'Últimos 90 dias', value: 90 },
  { label: 'Últimos 6 meses', value: 180 },
  { label: 'Último 1 ano', value: 365 },
  { label: 'Últimos 2 anos', value: 730 },
  { label: 'Todo o Histórico', value: 9999 },
];

const MONTH_OPTIONS = [
  { label: 'Todos os Meses', value: 'all' },
  { label: 'Janeiro', value: 0 },
  { label: 'Fevereiro', value: 1 },
  { label: 'Março', value: 2 },
  { label: 'Abril', value: 3 },
  { label: 'Maio', value: 4 },
  { label: 'Junho', value: 5 },
  { label: 'Julho', value: 6 },
  { label: 'Agosto', value: 7 },
  { label: 'Setembro', value: 8 },
  { label: 'Outubro', value: 9 },
  { label: 'Novembro', value: 10 },
  { label: 'Dezembro', value: 11 },
];

const YEAR_OPTIONS = [2024, 2025, 2026, 2027];

const Monitoring: React.FC<MonitoringProps> = ({ metrics, userId, userRole = 'Athlete', athletes = [], groups = [] }) => {
  const [viewMode, setViewMode] = useState<'group' | 'individual'>(userRole === 'Coach' ? 'group' : 'individual');
  const [modality, setModality] = useState<'both' | 'pool' | 'gym'>('both');
  const [tableType, setTableType] = useState<'athletes' | 'team'>('athletes');
  const [selectedGroupId, setSelectedGroupId] = useState<string>('all'); // 'all' = equipe toda; ou uma categoria
  const [selectedAthleteId, setSelectedAthleteId] = useState<string>(athletes[0]?.id || '');
  const [period, setPeriod] = useState<number>(14);
  const [selectedMonth, setSelectedMonth] = useState<number | 'all'>('all');
  const [selectedYear, setSelectedYear] = useState<number>(2026);
  const [isChartMaximized, setIsChartMaximized] = useState(false);

  const formatDate = (dateStr: string) => dateStr.slice(8, 10) + '/' + dateStr.slice(5, 7);
  
  // Garantir unicidade dos atletas para evitar erros de chave duplicada
  const uniqueAthletes = useMemo(() => {
    return Array.from(new Map(athletes.map(a => [a.id, a])).values());
  }, [athletes]);

  const dates = useMemo(() => {
    const dList = [];
    
    // Datas no fuso local (toISOString usaria o horário de Londres e pularia um dia à noite)
    if (selectedMonth === 'all') {
      const today = todayStr();
      const effectivePeriod = period === 9999 ? 365 * 3 : period; 
      for (let i = effectivePeriod - 1; i >= 0; i--) {
        dList.push(addDays(today, -i));
      }
    } else {
      const daysInMonth = new Date(selectedYear, selectedMonth + 1, 0).getDate();
      for (let i = 1; i <= daysInMonth; i++) {
        dList.push(toDateStr(new Date(selectedYear, selectedMonth, i)));
      }
    }
    return dList;
  }, [period, selectedMonth, selectedYear]);

  const athletesInGroup = useMemo(() => 
    selectedGroupId === 'all' ? uniqueAthletes : uniqueAthletes.filter(a => a.groupId === selectedGroupId)
  , [selectedGroupId, uniqueAthletes]);

  // Os atletas chegam depois de a tela abrir: escolhe o primeiro quando a lista carrega
  useEffect(() => {
    if (uniqueAthletes.length > 0 && !uniqueAthletes.some(a => a.id === selectedAthleteId)) setSelectedAthleteId(uniqueAthletes[0].id);
  }, [uniqueAthletes, selectedAthleteId]);

  // Atleta vê só os próprios dados
  const athletesToFilter = useMemo(() => 
    userRole !== 'Coach'
      ? [userId]
      : viewMode === 'group' 
        ? athletesInGroup.map(a => a.id)
        : [selectedAthleteId]
  , [userRole, userId, viewMode, athletesInGroup, selectedAthleteId]);

  // ── Treinos: planos (meta) e respostas por sessão (realizado) ──────
  const isCoach = userRole === 'Coach';
  const [plans, setPlans] = useState<TrainingPlan[]>([]);
  const [feedback, setFeedback] = useState<SessionFeedback[]>([]);
  const [teams, setTeams] = useState<CoachTeam[]>([]);
  const [myContext, setMyContext] = useState<AthleteContext | null>(null);

  useEffect(() => {
    if (!userId) return;
    loadPlans().then(p => setPlans(p ?? []));
    loadFeedback().then(f => setFeedback(f ?? []));
    if (isCoach) loadCoachTeams(userId).then(setTeams);
    else loadAthleteContext(userId).then(setMyContext);
  }, [userId, isCoach]);

  // Equipes e grupos do atleta (decidem quais planos são dele)
  const contextOf = (athleteId: string): AthleteContext | null => {
    if (!isCoach) return myContext;
    return {
      athleteId,
      teamIds: new Set(teams.filter(t => t.athletes.some(a => a.id === athleteId)).map(t => t.id)),
      groupIds: new Set(teams.flatMap(t => t.groups).filter(g => g.athleteIds.includes(athleteId)).map(g => g.id)),
    };
  };

  // Água = Natação; Seco = Musculação, Preparação Física e Preventivo
  const kindOf = useMemo(() => new Map(plans.map(p => [p.id, p.kind])), [plans]);
  const isWater = (planId: string) => kindOf.get(planId) === 'Natação';
  const inModality = (planId: string) => modality === 'both' || (modality === 'pool' ? isWater(planId) : !isWater(planId));

  // Média ponderada: PSE = carga ÷ minutos; PSR = média simples
  const summarize = (list: SessionFeedback[]) => {
    const done = list.filter(f => f.completed && f.rpe != null && f.actualMinutes);
    const load = done.reduce((acc, f) => acc + sessionLoad(f), 0);
    const minutes = done.reduce((acc, f) => acc + (f.actualMinutes || 0), 0);
    const psrList = done.filter(f => f.psr != null).map(f => f.psr as number);
    return {
      sessions: done.length,
      load,
      pse: minutes > 0 ? load / minutes : 0,
      psr: psrList.length > 0 ? psrList.reduce((a, b) => a + b, 0) / psrList.length : 0,
    };
  };

  const chartData = useMemo(() => {
    return dates.map(date => {
      const dayFeedback = feedback.filter(f => f.sessionDate === date && athletesToFilter.includes(f.athleteId));
      const inMod = dayFeedback.filter(f => inModality(f.planId));

      // Realizado: média entre quem treinou no dia (no individual, o próprio atleta)
      const perAthlete = athletesToFilter.map(id => summarize(inMod.filter(f => f.athleteId === id))).filter(s => s.sessions > 0);
      const realized = perAthlete.length > 0 ? perAthlete.reduce((acc, s) => acc + s.load, 0) / perAthlete.length : 0;

      // Meta: minutos previstos × PSE prevista dos planos do dia (média entre quem tinha treino)
      const plannedPer = athletesToFilter.map(id => {
        const ctx = contextOf(id);
        if (!ctx) return null;
        const dayPlans = sessionsOn(plans, ctx, date).filter(p => inModality(p.id));
        if (dayPlans.length === 0) return null;
        return dayPlans.reduce((acc, p) => acc + (plannedLoad(p) || 0), 0);
      }).filter((v): v is number => v !== null);
      const planned = plannedPer.length > 0 ? plannedPer.reduce((a, b) => a + b, 0) / plannedPer.length : 0;

      const water = summarize(dayFeedback.filter(f => isWater(f.planId)));
      const dry = summarize(dayFeedback.filter(f => !isWater(f.planId)));

      return {
        formattedDate: formatDate(date),
        realized: Number(realized.toFixed(1)),
        planned: Number(planned.toFixed(1)),
        psr: Number(water.psr.toFixed(2)),
        rpe: Number(water.pse.toFixed(2)),
        psrGym: Number(dry.psr.toFixed(2)),
        rpeGym: Number(dry.pse.toFixed(2)),
      };
    }).filter(d => (selectedMonth === 'all' && period === 9999) ? (d.realized > 0 || d.planned > 0) : true);
  }, [dates, feedback, plans, teams, myContext, modality, athletesToFilter, period, selectedMonth]);

  // Média de um campo do diário (null quando não há diário no período)
  const diaryAvg = (list: DailyMetric[], key: string) =>
    list.length > 0 ? list.reduce((acc, m) => acc + (Number((m as any)[key]) || 0), 0) / list.length : 0;

  const individualAverages = useMemo(() => {
    return athletesInGroup.map(athlete => {
      // Diário: um por dia (o último)
      const byDate: Record<string, DailyMetric> = {};
      metrics.filter(m => dates.includes(m.date) && m.athleteId === athlete.id).forEach(m => { byDate[m.date] = m; });
      const diary = Object.values(byDate).sort((a, b) => a.date.localeCompare(b.date));

      const periodFeedback = feedback.filter(f => f.athleteId === athlete.id && dates.includes(f.sessionDate));
      const all = summarize(periodFeedback.filter(f => inModality(f.planId)));
      const water = summarize(periodFeedback.filter(f => isWater(f.planId)));
      const dry = summarize(periodFeedback.filter(f => !isWater(f.planId)));

      return {
        ...athlete,
        hasData: diary.length > 0,
        hasTraining: all.sessions > 0 || water.sessions > 0 || dry.sessions > 0,
        totalLoad: all.load,             // carga somada no período
        rpe: water.pse,
        psr: water.psr,
        gymRpe: dry.pse,
        gymPsr: dry.psr,
        fatigue: diaryAvg(diary, 'fatigue'),
        stress: diaryAvg(diary, 'stress'),
        mood: diaryAvg(diary, 'mood'),
        soreness: diaryAvg(diary, 'soreness'),
        sleep: diaryAvg(diary, 'sleepHours'),
        urine: diaryAvg(diary, 'urineColor'),
        bedtime: diary[diary.length - 1]?.bedtime,
        wakeTime: diary[diary.length - 1]?.wakeTime,
      };
    });
  }, [athletesInGroup, metrics, dates, feedback, plans, modality]);

  const teamAverage = useMemo(() => {
    const withDiary = individualAverages.filter(a => a.hasData);
    const withTraining = individualAverages.filter(a => a.hasTraining);
    if (withDiary.length === 0 && withTraining.length === 0) return null;
    const avg = (list: any[], key: string) => list.length > 0 ? list.reduce((acc, a) => acc + a[key], 0) / list.length : 0;
    return {
      rpe: avg(withTraining, 'rpe'),
      psr: avg(withTraining, 'psr'),
      gymRpe: avg(withTraining, 'gymRpe'),
      gymPsr: avg(withTraining, 'gymPsr'),
      totalLoad: avg(withTraining, 'totalLoad'),
      fatigue: avg(withDiary, 'fatigue'),
      stress: avg(withDiary, 'stress'),
      mood: avg(withDiary, 'mood'),
      soreness: avg(withDiary, 'soreness'),
      sleep: avg(withDiary, 'sleep'),
      urine: avg(withDiary, 'urine'),
    };
  }, [individualAverages]);

  const biomedicalAverages = useMemo(() => {
    const latest: Record<string, DailyMetric> = {};
    metrics.filter(m => dates.includes(m.date) && athletesToFilter.includes(m.athleteId || ''))
      .forEach(m => { latest[`${m.date}_${m.athleteId}`] = m; });
    const diary = Object.values(latest);
    if (diary.length === 0) return null;
    const training = summarize(feedback.filter(f => dates.includes(f.sessionDate) && athletesToFilter.includes(f.athleteId) && inModality(f.planId)));
    return {
      readiness: diaryAvg(diary, 'readinessScore'),
      sleep: diaryAvg(diary, 'sleepHours'),
      sleepQuality: diaryAvg(diary, 'sleepQuality'),
      fatigue: diaryAvg(diary, 'fatigue'),
      stress: diaryAvg(diary, 'stress'),
      mood: diaryAvg(diary, 'mood'),
      soreness: diaryAvg(diary, 'soreness'),
      urine: diaryAvg(diary, 'urineColor'),
      sessionPse: training.pse,
      sessionPsr: training.psr,
    };
  }, [metrics, dates, athletesToFilter, feedback, plans, modality]);

  const getPositiveColor = (v: number) => { 
    if (v <= 4) return 'bg-red-500 text-white'; 
    if (v <= 6) return 'bg-yellow-400 text-slate-800'; 
    return 'bg-emerald-500 text-white'; 
  };
  
  const getNegativeColor = (v: number) => { 
    if (v <= 3) return 'bg-emerald-500 text-white'; 
    if (v <= 6) return 'bg-yellow-400 text-slate-800'; 
    return 'bg-red-500 text-white'; 
  };

  const BioStatusCard = ({ icon: Icon, label, value, color, max = 10, unit = "" }: any) => (
    <div className="bg-slate-900/60 border border-white/5 p-5 rounded-2xl group hover:border-primary/40 transition-all shadow-xl backdrop-blur-sm">
      <div className="flex justify-between items-start mb-4">
        <div className={`p-2.5 rounded-xl bg-white/5 ${color} shadow-inner`}><Icon size={20} /></div>
        <div className="text-right">
          <span className="text-[12px] font-black text-slate-500 uppercase italic block tracking-tighter">Média do Período</span>
          <span className="text-xl font-black text-white italic font-mono leading-none">{value.toFixed(1).replace('.', ',')}{unit}</span>
        </div>
      </div>
      <p className="text-[12px] font-black text-slate-400 uppercase tracking-widest mb-3">{label}</p>
      <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
        <div 
          className={`h-full transition-all duration-1000 ${color.replace('text-', 'bg-')}`} 
          style={{ width: `${(value / max) * 100}%` }}
        ></div>
      </div>
    </div>
  );

  return (
    <div className="space-y-6 animate-in fade-in pb-24">
      {/* FILTER HUD */}
      <div className="bg-surface border border-white/5 p-6 rounded-3xl flex flex-col lg:flex-row justify-between items-center gap-6 shadow-2xl relative overflow-hidden">
        <div className="flex items-center gap-4">
           <div className="p-3 bg-primary/20 rounded-xl text-primary border border-primary/20 shadow-inner"><BarChart2 size={24}/></div>
           <div>
              <h2 className="text-xl font-black text-white italic uppercase tracking-tighter leading-none">Monitoramento</h2>
              <p className="text-[12px] text-slate-500 font-mono uppercase tracking-[0.2em] mt-1">Planejado x realizado</p>
           </div>
        </div>
        
        <div className="flex flex-wrap gap-4 w-full lg:w-auto relative z-10">
           {userRole === 'Coach' && (<>
           <div className="flex bg-slate-950 p-1 rounded-xl border border-white/10 shadow-inner">
              <button onClick={() => setViewMode('individual')} className={`px-4 py-2 text-[12px] font-black rounded-lg transition-all ${viewMode === 'individual' ? 'bg-primary text-white shadow-lg' : 'text-slate-500'}`}>INDIVIDUAL</button>
              <button onClick={() => setViewMode('group')} className={`px-4 py-2 text-[12px] font-black rounded-lg transition-all ${viewMode === 'group' ? 'bg-primary text-white shadow-lg' : 'text-slate-500'}`}>EQUIPE</button>
           </div>
           
           <div className="flex items-center gap-2 bg-white/5 p-1 px-3 rounded-xl border border-white/5">
              <Filter size={14} className="text-slate-500" />
              {viewMode === 'group' ? (
                <select value={selectedGroupId} onChange={(e) => setSelectedGroupId(e.target.value)} className="bg-transparent text-[12px] font-black uppercase text-white outline-none min-w-[120px] cursor-pointer">
                  <option value="all" className="bg-slate-900">Todos os atletas</option>
                  {groups.map(g => <option key={g.id} value={g.id} className="bg-slate-900">{g.name}</option>)}
                </select>
              ) : (
                <select value={selectedAthleteId} onChange={(e) => setSelectedAthleteId(e.target.value)} className="bg-transparent text-[12px] font-black uppercase text-white outline-none min-w-[120px] cursor-pointer">
                  {uniqueAthletes.map(a => <option key={a.id} value={a.id} className="bg-slate-900">{a.name}</option>)}
                </select>
              )}
            </div>
           </>)}

           <div className="flex bg-slate-950 p-1 rounded-xl border border-white/10 shadow-inner">
              <button onClick={() => setModality('both')} className={`px-4 py-2 text-[12px] font-black rounded-lg transition-all ${modality === 'both' ? 'bg-primary text-white shadow-lg' : 'text-slate-500 hover:text-white'}`}>AMBOS</button>
              <button onClick={() => setModality('pool')} className={`px-4 py-2 text-[12px] font-black rounded-lg transition-all ${modality === 'pool' ? 'bg-sky-500 text-white shadow-lg' : 'text-slate-500 hover:text-white'}`}>ÁGUA</button>
              <button onClick={() => setModality('gym')} className={`px-4 py-2 text-[12px] font-black rounded-lg transition-all ${modality === 'gym' ? 'bg-indigo-500 text-white shadow-lg' : 'text-slate-500 hover:text-white'}`}>SECO</button>
           </div>

           <div className="flex flex-wrap gap-2 items-center">
              <div className="relative">
                <select 
                  value={period} 
                  disabled={selectedMonth !== 'all'}
                  onChange={(e) => setPeriod(Number(e.target.value))} 
                  className={`p-2 px-4 bg-slate-900 border rounded-xl text-[12px] font-black uppercase outline-none italic shadow-lg transition-all cursor-pointer ${selectedMonth === 'all' ? 'border-primary/40 text-primary' : 'border-white/5 text-slate-700 opacity-50'}`}
                >
                  {PERIOD_OPTIONS.map(opt => <option key={opt.value} value={opt.value} className="bg-slate-900">{opt.label}</option>)}
                </select>
              </div>

              <div className="relative">
                <select 
                  value={selectedMonth} 
                  onChange={(e) => setSelectedMonth(e.target.value === 'all' ? 'all' : Number(e.target.value))}
                  className={`p-2 px-4 bg-slate-900 border rounded-xl text-[12px] font-black uppercase outline-none italic shadow-lg transition-all cursor-pointer ${selectedMonth !== 'all' ? 'border-accent/40 text-accent' : 'border-white/5 text-slate-500'}`}
                >
                  {MONTH_OPTIONS.map(opt => <option key={opt.value} value={opt.value} className="bg-slate-900">{opt.label}</option>)}
                </select>
              </div>

              <div className="relative">
                <select 
                  value={selectedYear} 
                  onChange={(e) => setSelectedYear(Number(e.target.value))}
                  className="p-2 px-4 bg-slate-900 border border-white/5 rounded-xl text-[12px] font-black uppercase text-slate-400 outline-none italic shadow-lg cursor-pointer"
                >
                  {YEAR_OPTIONS.map(y => <option key={y} value={y} className="bg-slate-900">{y}</option>)}
                </select>
              </div>
           </div>
        </div>
      </div>

      {/* MAIN LOAD CHART */}
      <div className="hud-card border border-white/5 rounded-3xl p-8 shadow-2xl relative overflow-hidden">
        <div className="absolute top-4 right-4 z-10 lg:hidden text-black font-black">
          <button 
            onClick={() => setIsChartMaximized(true)}
            className="p-2.5 bg-white/5 backdrop-blur-md rounded-xl border border-white/10 text-primary hover:bg-white/10 transition-all shadow-xl active:scale-95"
            title="Ampliar Gráfico"
          >
            <Maximize2 size={18} />
          </button>
        </div>
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-8">
           <h3 className="text-xs font-black text-white uppercase tracking-widest flex items-center italic">
            <Activity className="mr-2 text-primary" size={18} /> 
            Análise de Carga: {selectedMonth === 'all' ? (period === 9999 ? 'Todo o Histórico' : `${period} dias`) : `${MONTH_OPTIONS.find(m => m.value === selectedMonth)?.label} ${selectedYear}`}
          </h3>
          <div className="flex flex-wrap gap-4">
             <div className="flex items-center gap-2"><div className="w-2 h-2 rounded-full bg-sky-400/50"></div><span className="text-[12px] font-black text-sky-400 uppercase italic">META PLANEJADA</span></div>
             <div className="flex items-center gap-2"><div className="w-2 h-2 rounded-full bg-slate-200"></div><span className="text-[12px] font-bold text-slate-500 uppercase">Campo (Realizada)</span></div>
             <div className="flex items-center gap-2"><div className="w-2 h-2 rounded-full bg-emerald-500"></div><span className="text-[12px] font-bold text-slate-500 uppercase">Recuperação (PSR)</span></div>
             <div className="flex items-center gap-2"><div className="w-2 h-2 rounded-full bg-rose-500"></div><span className="text-[12px] font-bold text-slate-500 uppercase">Esforço (PSE)</span></div>
          </div>
        </div>
        <p className="text-[12px] text-slate-400 mb-4 leading-relaxed">
          <strong className="text-slate-200">Meta</strong> = minutos previstos × PSE prevista dos treinos do dia.
          <strong className="text-slate-200"> Realizada</strong> = PSE × minutos que o atleta informou (na equipe, média de quem treinou).
          Água = Natação; Seco = Musculação, Preparação Física e Preventivo.
        </p>
        <div className="h-96">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={chartData} margin={{top: 20, right: 0, left: -20, bottom: 0}}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(255,255,255,0.05)" />
              <XAxis 
                dataKey="formattedDate" 
                stroke="#475569" 
                tick={{fontSize: 12}} 
                fontStyle="italic"
                interval={dates.length > 31 ? (dates.length > 365 ? 90 : 30) : (dates.length > 14 ? 2 : 0)} 
              />
              <YAxis yAxisId="left" stroke="#475569" tick={{fontSize: 12}} />
              <YAxis yAxisId="right" orientation="right" domain={[0, 10]} stroke="#f43f5e" tick={{fontSize: 12}} />
              <Tooltip 
                contentStyle={{ backgroundColor: '#0f172a', borderRadius: '12px', border: '1px solid rgba(14,165,233,0.2)', boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.5)' }}
                labelStyle={{ fontWeight: 'black', color: '#f1f5f9', marginBottom: '8px', textTransform: 'uppercase' }}
                itemStyle={{ fontSize: '12px', fontWeight: 'bold' }}
              />
              <Legend verticalAlign="top" height={36} iconSize={8} wrapperStyle={{ fontSize: '12px', textTransform: 'uppercase', fontWeight: '900', fontStyle: 'italic', paddingBottom: '20px' }} />
              <Bar yAxisId="left" dataKey="planned" name="META PLANEJADA" fill="#38bdf8" fillOpacity={0.3} radius={[4, 4, 0, 0]} barSize={dates.length > 60 ? 2 : 24} />
              <Bar yAxisId="left" dataKey="realized" name="CARGA REALIZADA" fill="#f1f5f9" radius={[4, 4, 0, 0]} barSize={dates.length > 60 ? 2 : 24} />
              
              {(modality === 'both' || modality === 'pool') && (
                <>
                  <Bar yAxisId="right" dataKey="psr" name="RECUPERAÇÃO ÁGUA (PSR)" fill="#10b981" radius={[4, 4, 0, 0]} barSize={dates.length > 31 ? 2 : 12} />
                  <Bar yAxisId="right" dataKey="rpe" name="ESFORÇO ÁGUA (PSE)" fill="#f43f5e" radius={[4, 4, 0, 0]} barSize={dates.length > 31 ? 2 : 12} />
                </>
              )}
              
              {(modality === 'both' || modality === 'gym') && (
                <>
                  <Bar yAxisId="right" dataKey="psrGym" name="RECUPERAÇÃO SECO (PSR)" fill="#0ea5e9" radius={[4, 4, 0, 0]} barSize={dates.length > 31 ? 2 : 12} />
                  <Bar yAxisId="right" dataKey="rpeGym" name="ESFORÇO SECO (PSE)" fill="#f59e0b" radius={[4, 4, 0, 0]} barSize={dates.length > 31 ? 2 : 12} />
                </>
              )}
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* MODAL DE AMPLIFICAÇÃO DO GRÁFICO DE CARGA */}
      {isChartMaximized && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/95 backdrop-blur-2xl animate-in fade-in duration-300">
           <div className="w-full h-full p-4 md:p-12 flex flex-col gap-6">
              <div className="flex justify-between items-center bg-slate-900 p-6 rounded-3xl border border-white/10 shadow-2xl">
                 <div className="flex items-center gap-4">
                    <div className="p-3 bg-primary/10 rounded-2xl border border-primary/20 text-primary">
                       <BarChart3 size={24} />
                    </div>
                    <div>
                        <h3 className="text-xl font-black text-white italic uppercase tracking-tighter leading-none">Análise de Carga</h3>
                        <p className="text-[12px] font-black text-primary uppercase tracking-[0.2em] mt-1">Carga planejada e realizada</p>
                    </div>
                 </div>
                 <button 
                   onClick={() => setIsChartMaximized(false)}
                   className="w-14 h-14 flex items-center justify-center bg-white/5 rounded-2xl text-white hover:bg-danger hover:text-white transition-all shadow-lg active:scale-95"
                 >
                   <X size={32} />
                 </button>
              </div>

              <div className="flex-1 bg-surface border border-white/10 rounded-[3rem] p-8 shadow-[0_0_100px_rgba(14,165,233,0.1)] relative overflow-hidden flex items-center justify-center">
                 <div className="absolute inset-0 opacity-5 pointer-events-none">
                    <div className="absolute top-0 left-0 w-full h-full bg-[radial-gradient(circle_at_50%_50%,rgba(14,165,233,0.2),transparent_70%)]"></div>
                 </div>
                 <div className="w-full h-full max-h-[80vh]">
                    <ResponsiveContainer width="100%" height="100%">
                       <ComposedChart data={chartData} margin={{top: 20, right: 0, left: -20, bottom: 0}}>
                         <CartesianGrid strokeDasharray="5 5" vertical={false} stroke="rgba(255,255,255,0.05)" />
                         <XAxis 
                           dataKey="formattedDate" 
                           stroke="#64748b" 
                           tick={{fontSize: 12, fontStyle: 'italic'}} 
                           dy={10}
                         />
                         <YAxis yAxisId="left" stroke="#475569" tick={{fontSize: 12}} />
                         <YAxis yAxisId="right" orientation="right" domain={[0, 10]} stroke="#f43f5e" tick={{fontSize: 12}} />
                         <Tooltip 
                           contentStyle={{ 
                             backgroundColor: '#0f172a', 
                             border: '1px solid rgba(14,165,233,0.3)', 
                             borderRadius: '20px',
                             boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.5)',
                             padding: '16px'
                           }} 
                           labelStyle={{ color: '#0ea5e9', fontWeight: '900', marginBottom: '8px', textTransform: 'uppercase', fontStyle: 'italic' }}
                         />
                         <Legend verticalAlign="top" height={60} iconSize={12} wrapperStyle={{ fontSize: '12px', textTransform: 'uppercase', fontWeight: '900', fontStyle: 'italic', paddingBottom: '30px' }} />
                         
                         <Bar yAxisId="left" dataKey="planned" name="META" fill="#38bdf8" fillOpacity={0.4} radius={[6, 6, 0, 0]} />
                         <Bar yAxisId="left" dataKey="realized" name="REALIZADO" fill="#f1f5f9" radius={[6, 6, 0, 0]} />
                         
                         {(modality === 'both' || modality === 'pool') && (
                           <>
                             <Bar yAxisId="right" dataKey="psr" name="PSR ÁGUA" fill="#10b981" radius={[4, 4, 0, 0]} />
                             <Bar yAxisId="right" dataKey="rpe" name="PSE ÁGUA" fill="#f43f5e" radius={[4, 4, 0, 0]} />
                           </>
                         )}
                         
                         {(modality === 'both' || modality === 'gym') && (
                           <>
                             <Bar yAxisId="right" dataKey="psrGym" name="PSR SECO" fill="#0ea5e9" radius={[4, 4, 0, 0]} />
                             <Bar yAxisId="right" dataKey="rpeGym" name="PSE SECO" fill="#f59e0b" radius={[4, 4, 0, 0]} />
                           </>
                         )}
                       </ComposedChart>
                    </ResponsiveContainer>
                 </div>
              </div>

              <div className="bg-slate-900 border border-white/5 p-6 rounded-3xl text-center">
                 <p className="text-[12px] font-black text-slate-500 uppercase tracking-widest mb-1 italic">Status Consolidado</p>
                 <div className="flex justify-center gap-12">
                    <div className="text-center">
                       <span className="text-[12px] font-black text-slate-500 uppercase block">Prontidão</span>
                       <span className="text-2xl font-black text-success italic font-mono">{biomedicalAverages?.readiness.toFixed(0)}%</span>
                    </div>
                    <div className="text-center">
                       <span className="text-[12px] font-black text-slate-500 uppercase block">Sono</span>
                       <span className="text-2xl font-black text-white italic font-mono">{biomedicalAverages?.sleep.toFixed(1).replace('.', ',')}h</span>
                    </div>
                    <div className="text-center">
                       <span className="text-[12px] font-black text-slate-500 uppercase block">Estresse</span>
                       <span className="text-2xl font-black text-amber-500 italic font-mono">{biomedicalAverages?.stress.toFixed(1).replace('.', ',')}</span>
                    </div>
                 </div>
              </div>
           </div>
        </div>
      )}

      {/* CARGA SEMANAL (só o técnico vê) */}
      {isCoach && (
        <div className="bg-surface border border-white/5 rounded-3xl p-6 space-y-4">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-primary/10 rounded-lg text-primary"><TrendingUp size={18} /></div>
            <h3 className="text-sm font-black text-white uppercase italic tracking-widest">Carga semanal (últimos 7 dias)</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="text-[12px] uppercase text-slate-400 border-b border-white/5">
                  <th className="py-2 pr-4">Atleta</th>
                  <th className="py-2 pr-4 text-right">Carga 7 dias</th>
                  <th className="py-2 pr-4 text-right">Média semanal (4 sem.)</th>
                  <th className="py-2 pr-4">Aguda × crônica (ACWR)</th>
                  <th className="py-2 pr-4 text-right">Monotonia</th>
                  <th className="py-2 pr-4 text-right">Strain</th>
                  <th className="py-2 text-right">Metragem</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {athletesInGroup.map((a) => {
                  const w = weeklyLoad(feedback, plans, a.id, todayStr());
                  return (
                    <tr key={a.id} className="text-slate-200">
                      <td className="py-3 pr-4 font-bold text-white">{a.name}</td>
                      <td className="py-3 pr-4 text-right font-mono">{w.acute} <span className="text-slate-500 text-[12px]">({w.sessions} {w.sessions === 1 ? 'treino' : 'treinos'})</span></td>
                      <td className="py-3 pr-4 text-right font-mono">{w.chronic ?? '—'}</td>
                      <td className={`py-3 pr-4 font-bold ${ACWR_COLOR[w.acwrStatus]}`}>
                        {w.acwr != null ? `${w.acwr.toFixed(2).replace('.', ',')} · ` : ''}{ACWR_LABEL[w.acwrStatus]}
                      </td>
                      <td className={`py-3 pr-4 text-right font-mono ${w.monotony != null && w.monotony > MONOTONY_HIGH ? 'text-amber-300 font-bold' : ''}`}>{w.monotony == null ? '—' : w.monotony >= MONOTONY_MAX ? '10+' : w.monotony.toFixed(2).replace('.', ',')}</td>
                      <td className="py-3 pr-4 text-right font-mono">{w.strain ?? '—'}</td>
                      <td className="py-3 text-right font-mono">{w.meters ? `${w.meters.toLocaleString('pt-BR')} m` : '—'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="text-[12px] text-slate-400 space-y-1 leading-relaxed">
            <p><strong className="text-slate-200">ACWR</strong> = carga dos últimos 7 dias ÷ média semanal das últimas 4 semanas. 0,8 a 1,3: ritmo parecido com o normal do atleta; acima de 1,5: a carga subiu rápido (sinal de atenção, não previsão de lesão); abaixo de 0,8: semana mais leve (comum em polimento). Precisa de 3 semanas de respostas.</p>
            <p><strong className="text-slate-200">Monotonia</strong> = carga média do dia ÷ variação entre os dias (folga conta como 0). Acima de 2: semana repetitiva, sem dias leves. <strong className="text-slate-200">Strain</strong> = carga da semana × monotonia: sobe quando a semana é pesada e repetitiva.</p>
            <p><strong className="text-slate-200">Metragem</strong> = metragem prevista dos treinos de água que o atleta marcou como feitos. O atleta não vê estes números.</p>
          </div>
        </div>
      )}

      {/* BIOMEDICAL STATUS GRID */}
      <div className="space-y-6">
         <div className="flex items-center gap-4 px-1">
            <div className="p-2 bg-primary/10 rounded-lg text-primary"><ShieldAlert size={18} /></div>
            <h3 className="text-sm font-black text-white uppercase italic tracking-widest">Bem-estar no período</h3>
            <div className="h-px bg-white/5 flex-1"></div>
            {biomedicalAverages && (
               <div className="bg-slate-900 px-4 py-1.5 rounded-full border border-primary/20">
                  <span className="text-[12px] font-black text-slate-500 uppercase italic mr-2">Prontidão Média:</span>
                  <span className={`text-sm font-black italic font-mono ${biomedicalAverages.readiness > 80 ? 'text-success' : 'text-primary'}`}>{biomedicalAverages.readiness.toFixed(0)}%</span>
               </div>
            )}
         </div>

         {biomedicalAverages ? (
           <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 animate-in slide-in-from-bottom-4">
               <BioStatusCard icon={Moon} label="Média de Sono" value={biomedicalAverages.sleep} color="text-indigo-400" max={12} unit="h" />
               <BioStatusCard icon={Zap} label="Índice de Fadiga" value={biomedicalAverages.fatigue} color="text-rose-400" />
               <BioStatusCard icon={Brain} label="Carga de Estresse" value={biomedicalAverages.stress} color="text-amber-400" />
               <BioStatusCard icon={Smile} label="Estado de Humor" value={biomedicalAverages.mood} color="text-emerald-400" />
               <BioStatusCard icon={Flame} label="Dor Muscular" value={biomedicalAverages.soreness} color="text-red-500" />
               <BioStatusCard icon={Activity} label="Qualidade Sono" value={biomedicalAverages.sleepQuality} color="text-sky-400" />
               <BioStatusCard icon={Zap} label="PSE médio dos treinos" value={biomedicalAverages.sessionPse} color="text-rose-500" />
               <BioStatusCard icon={Battery} label="PSR médio dos treinos" value={biomedicalAverages.sessionPsr} color="text-emerald-500" />
               
               <div className="bg-slate-900/60 border border-white/5 p-5 rounded-2xl flex flex-col justify-between shadow-xl backdrop-blur-sm">
                  <div className="flex justify-between items-start">
                     <div className="p-2.5 rounded-xl bg-white/5 text-yellow-400 shadow-inner"><Droplets size={20} /></div>
                     <div className="text-right">
                        <span className="text-[12px] font-black text-slate-500 uppercase italic block tracking-tighter">Hidratação</span>
                        <div className="w-6 h-6 rounded-full border-2 border-white/20 mt-1 ml-auto shadow-lg" style={{ backgroundColor: URINE_COLORS[Math.round(biomedicalAverages.urine) - 1] || '#fff' }}></div>
                     </div>
                  </div>
                  <p className="text-[12px] font-black text-slate-400 uppercase tracking-widest mt-4">Cor da Urina Média</p>
                  <span className="text-[12px] text-slate-600 font-bold uppercase mt-1 italic">Tabela de Armstrong</span>
               </div>

               <div className="bg-primary/5 border border-primary/20 p-5 rounded-2xl flex flex-col justify-center items-center text-center shadow-xl">
                  <TrendingUp size={28} className="text-primary mb-3" />
                  <p className="text-[12px] font-black text-white uppercase italic tracking-widest">Tendência do Ciclo</p>
                  <span className="text-xs font-bold text-primary uppercase mt-2 px-3 py-1 bg-primary/10 rounded-full border border-primary/20">Análise de Adaptabilidade</span>
               </div>
            </div>

            <div className="bg-white rounded-3xl border border-slate-200 overflow-hidden shadow-2xl animate-in slide-in-from-bottom-6 mt-8">
              <div className="p-5 bg-slate-950 border-b border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <HeartPulse className="text-primary" size={24} />
                  <h3 className="text-lg font-black text-white uppercase italic tracking-tighter">Resumo por atleta</h3>
                </div>
                
                <div className="flex bg-slate-900 p-1 rounded-xl border border-white/10 shadow-inner">
                  <button 
                    onClick={() => setTableType('athletes')} 
                    className={`flex items-center gap-2 px-6 py-2 text-[12px] font-black rounded-lg transition-all ${tableType === 'athletes' ? 'bg-primary text-white shadow-lg' : 'text-slate-500 hover:text-slate-400'}`}
                  >
                    <User size={12} /> ATLETAS
                  </button>
                  <button 
                    onClick={() => setTableType('team')} 
                    className={`flex items-center gap-2 px-6 py-2 text-[12px] font-black rounded-lg transition-all ${tableType === 'team' ? 'bg-primary text-white shadow-lg' : 'text-slate-500 hover:text-slate-400'}`}
                  >
                    <Users size={12} /> MÉDIA DA EQUIPE
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-center border-collapse">
                  <thead>
                    <tr className="bg-slate-50 text-[12px] font-black text-slate-400 uppercase tracking-widest border-b border-slate-200">
                      <th className="px-6 py-5 border-r border-slate-200 text-left sticky left-0 bg-slate-50 z-10">
                        {tableType === 'athletes' ? 'NADADOR' : 'GRUPO ANALISADO'}
                      </th>
                      <th className="px-4 py-5 font-black text-slate-800">CARGA {tableType === 'athletes' ? 'TOTAL' : 'MÉDIA'}</th>
                      <th className="px-4 py-5">
                        {modality === 'both' ? 'PSE (Á/S)' : modality === 'pool' ? 'PSE ÁGUA' : 'PSE SECO'}
                      </th>
                      <th className="px-4 py-5">
                        {modality === 'both' ? 'PSR (Á/S)' : modality === 'pool' ? 'PSR ÁGUA' : 'PSR SECO'}
                      </th>
                      <th className="px-4 py-5">FADIGA</th>
                      <th className="px-4 py-5">ESTRESSE</th>
                      <th className="px-4 py-5">HUMOR</th>
                      <th className="px-4 py-5">DOR</th>
                      <th className="px-4 py-5">SONO</th>
                      <th className="px-6 py-5">URINA</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {tableType === 'athletes' ? (
                       individualAverages.map((athlete, idx) => {
                        return (
                          <tr key={`${athlete.id}_${idx}`} className="group hover:bg-slate-50 transition-colors">
                            <td className="px-6 py-4 border-r border-slate-200 text-left sticky left-0 bg-white group-hover:bg-slate-50 z-10">
                              <div className="flex flex-col">
                                <span className="text-[12px] font-black text-slate-800 uppercase italic leading-none">{athlete.name}</span>
                                <span className="text-[12px] text-slate-400 uppercase font-mono mt-1">{categoryName(athlete.groupId)}</span>
                              </div>
                            </td>
                            <td className="px-4 py-4 font-mono font-black text-slate-900 text-[15px]">
                               {(athlete as any).hasTraining ? Math.round((athlete as any).totalLoad) : '---'}
                            </td>
                            <td className="px-2 py-4">
                              {(athlete as any).hasTraining ? (
                                <div className={`px-2 h-8 mx-auto flex items-center justify-center rounded-lg font-black text-[12px] shadow-sm ${getNegativeColor(modality === 'gym' ? (athlete as any).gymRpe : (athlete as any).rpe)}`}>
                                  {modality === 'both' 
                                    ? `${(athlete as any).rpe.toFixed(1).replace('.', ',')} / ${(athlete as any).gymRpe.toFixed(1).replace('.', ',')}`
                                    : modality === 'pool' 
                                      ? (athlete as any).rpe.toFixed(1).replace('.', ',')
                                      : (athlete as any).gymRpe.toFixed(1).replace('.', ',')
                                  }
                                </div>
                              ) : '-'}
                            </td>
                            <td className="px-2 py-4">
                              {(athlete as any).hasTraining ? (
                                <div className={`px-2 h-8 mx-auto flex items-center justify-center rounded-lg font-black text-[12px] shadow-sm ${getPositiveColor(modality === 'gym' ? (athlete as any).gymPsr : (athlete as any).psr)}`}>
                                  {modality === 'both' 
                                    ? `${(athlete as any).psr.toFixed(1).replace('.', ',')} / ${(athlete as any).gymPsr.toFixed(1).replace('.', ',')}`
                                    : modality === 'pool' 
                                      ? (athlete as any).psr.toFixed(1).replace('.', ',')
                                      : (athlete as any).gymPsr.toFixed(1).replace('.', ',')
                                  }
                                </div>
                              ) : '-'}
                            </td>
                            <td className="px-2 py-4">
                              {(athlete as any).hasData ? (
                                <div className={`w-10 h-8 mx-auto flex items-center justify-center rounded-lg font-black text-xs shadow-sm ${getNegativeColor((athlete as any).fatigue)}`}>
                                  {(athlete as any).fatigue.toFixed(1).replace('.', ',')}
                                </div>
                              ) : '-'}
                            </td>
                            <td className="px-2 py-4">
                              {(athlete as any).hasData ? (
                                <div className={`w-10 h-8 mx-auto flex items-center justify-center rounded-lg font-black text-xs shadow-sm ${getNegativeColor((athlete as any).stress)}`}>
                                  {(athlete as any).stress.toFixed(1).replace('.', ',')}
                                </div>
                              ) : '-'}
                            </td>
                            <td className="px-2 py-4">
                              {(athlete as any).hasData ? (
                                <div className={`w-10 h-8 mx-auto flex items-center justify-center rounded-lg font-black text-xs shadow-sm ${getPositiveColor((athlete as any).mood)}`}>
                                  {(athlete as any).mood.toFixed(1).replace('.', ',')}
                                </div>
                              ) : '-'}
                            </td>
                            <td className="px-2 py-4">
                              {(athlete as any).hasData ? (
                                <div className={`w-10 h-8 mx-auto flex items-center justify-center rounded-lg font-black text-xs shadow-sm ${getNegativeColor((athlete as any).soreness)}`}>
                                  {(athlete as any).soreness.toFixed(1).replace('.', ',')}
                                </div>
                              ) : '-'}
                            </td>
                            <td className="px-4 py-4 font-mono font-black text-slate-700">
                               {(athlete as any).hasData ? (
                                <div className="flex flex-col items-center">
                                  <span className="text-[15px]">{(athlete as any).sleep.toFixed(1).replace('.', ',')}h</span>
                                  <span className="text-[12px] text-slate-400 font-bold opacity-80">
                                    {(athlete as any).bedtime || '--:--'} às {(athlete as any).wakeTime || '--:--'}
                                  </span>
                                </div>
                              ) : '-'}
                            </td>
                            <td className="px-6 py-4">
                              {(athlete as any).hasData ? (
                                <div className="flex items-center justify-center gap-2">
                                  <div className="w-5 h-5 rounded-full border border-slate-200 shadow-sm" style={{ backgroundColor: URINE_COLORS[Math.round((athlete as any).urine) - 1] || '#fff' }}></div>
                                </div>
                              ) : '-'}
                            </td>
                          </tr>
                        );
                      })
                    ) : (
                      teamAverage ? (
                        <tr className="bg-white animate-in fade-in border-t-2 border-primary/20">
                          <td className="px-6 py-10 border-r border-slate-200 text-left sticky left-0 bg-white z-10">
                            <div className="flex items-center gap-3">
                              <Layers size={22} className="text-primary" />
                              <div>
                                <span className="text-[14px] font-black text-slate-800 uppercase italic leading-none block">MÉDIA GERAL DA EQUIPE</span>
                                <span className="text-[12px] text-slate-400 uppercase font-mono mt-1">Status de Supercompensação</span>
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-10 font-mono font-black text-primary text-2xl">
                            {Math.round(teamAverage.totalLoad)}
                          </td>
                          <td className="px-2 py-10">
                            <div className={`w-32 h-12 mx-auto flex items-center justify-center rounded-xl font-black text-sm shadow-lg ${getNegativeColor(modality === 'gym' ? teamAverage.gymRpe : teamAverage.rpe)}`}>
                              {modality === 'both' 
                                ? `${teamAverage.rpe.toFixed(1).replace('.', ',')} / ${teamAverage.gymRpe.toFixed(1).replace('.', ',')}`
                                : modality === 'pool' 
                                  ? teamAverage.rpe.toFixed(1).replace('.', ',')
                                  : teamAverage.gymRpe.toFixed(1).replace('.', ',')
                              }
                            </div>
                          </td>
                          <td className="px-2 py-10">
                            <div className={`w-32 h-12 mx-auto flex items-center justify-center rounded-xl font-black text-sm shadow-lg ${getPositiveColor(modality === 'gym' ? teamAverage.gymPsr : teamAverage.psr)}`}>
                              {modality === 'both' 
                                ? `${teamAverage.psr.toFixed(1).replace('.', ',')} / ${teamAverage.gymPsr.toFixed(1).replace('.', ',')}`
                                : modality === 'pool' 
                                  ? teamAverage.psr.toFixed(1).replace('.', ',')
                                  : teamAverage.gymPsr.toFixed(1).replace('.', ',')
                              }
                            </div>
                          </td>
                          <td className="px-2 py-10">
                            <div className={`w-14 h-12 mx-auto flex items-center justify-center rounded-xl font-black text-lg shadow-lg ${getNegativeColor(teamAverage.fatigue)}`}>
                              {teamAverage.fatigue.toFixed(1).replace('.', ',')}
                            </div>
                          </td>
                          <td className="px-2 py-10">
                            <div className={`w-14 h-12 mx-auto flex items-center justify-center rounded-xl font-black text-lg shadow-lg ${getNegativeColor(teamAverage.stress)}`}>
                              {teamAverage.stress.toFixed(1).replace('.', ',')}
                            </div>
                          </td>
                          <td className="px-2 py-10">
                            <div className={`w-14 h-12 mx-auto flex items-center justify-center rounded-xl font-black text-lg shadow-lg ${getPositiveColor(teamAverage.mood)}`}>
                              {teamAverage.mood.toFixed(1).replace('.', ',')}
                            </div>
                          </td>
                          <td className="px-2 py-10">
                            <div className={`w-14 h-12 mx-auto flex items-center justify-center rounded-xl font-black text-lg shadow-lg ${getNegativeColor(teamAverage.soreness)}`}>
                              {teamAverage.soreness.toFixed(1).replace('.', ',')}
                            </div>
                          </td>
                          <td className="px-4 py-10">
                            <span className="text-2xl font-black text-slate-700 italic font-mono">{teamAverage.sleep.toFixed(1).replace('.', ',')}h</span>
                          </td>
                          <td className="px-6 py-10">
                            <div className="flex flex-col items-center justify-center gap-2">
                              <div className="w-10 h-10 rounded-full border-2 border-slate-200 shadow-xl" style={{ backgroundColor: URINE_COLORS[Math.round(teamAverage.urine) - 1] || '#fff' }}></div>
                              <span className="text-[12px] font-black text-slate-500 uppercase">Nível {teamAverage.urine.toFixed(1).replace('.', ',')}</span>
                            </div>
                          </td>
                        </tr>
                      ) : (
                        <tr>
                          <td colSpan={10} className="py-20 text-slate-400 italic">Consolidando telemetria técnica...</td>
                        </tr>
                      )
                    )}
                  </tbody>
                </table>
              </div>
              <div className="p-3 bg-slate-900/50 flex justify-center border-t border-slate-800">
                <p className="text-[12px] text-slate-600 font-bold uppercase italic tracking-widest flex items-center gap-2">
                  <LayoutGrid size={10} /> Sincronização de Telemetria v.8.5.0
                </p>
              </div>
            </div>

            {/* FEEDBACKS DO PERÍODO */}
            {tableType === 'athletes' && individualAverages.filter(a => (a as any).hasData).some(a => metrics.some(m => m.athleteId === a.id && dates.includes(m.date) && m.notes)) && (
              <div className="mt-8 animate-in slide-in-from-bottom-4">
                <div className="flex items-center gap-4 mb-4 px-1">
                  <div className="p-2 bg-primary/10 rounded-lg text-primary shadow-sm"><MessageSquare size={18} /></div>
                  <h3 className="text-sm font-black text-white uppercase italic tracking-widest">Feedbacks e Observações do Período</h3>
                  <div className="h-px bg-white/5 flex-1"></div>
                </div>
                
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {individualAverages.filter(a => (a as any).hasData).flatMap((athlete, aIdx) => {
                    const athleteNotes = metrics.filter(m => m.athleteId === athlete.id && dates.includes(m.date) && m.notes);
                    return athleteNotes.map((m, mIdx) => (
                      <div key={`${m.athleteId}_${m.date}_${aIdx}_${mIdx}`} className="bg-slate-900/40 border border-white/5 p-5 rounded-2xl backdrop-blur-sm group hover:border-primary/30 transition-all shadow-xl">
                        <div className="flex items-center justify-between mb-3 pb-3 border-b border-white/5">
                          <div className="flex flex-col">
                            <span className="text-[12px] font-black text-white uppercase italic">{athlete.name}</span>
                            <span className="text-[12px] font-mono text-slate-500">{m.date}</span>
                          </div>
                          <span className="text-[12px] font-mono text-slate-500 font-bold tracking-tighter uppercase">{categoryName(athlete.groupId)}</span>
                        </div>
                        <p className="text-[12px] text-slate-300 font-medium italic leading-relaxed">
                          "{m.notes}"
                        </p>
                      </div>
                    ));
                  })}
                </div>
              </div>
            )}
           </>
         ) : (
            <div className="py-20 text-center border-2 border-dashed border-white/5 rounded-3xl opacity-20 bg-white/5">
               <Activity size={48} className="mx-auto mb-4 text-slate-500"/>
               <p className="font-black uppercase italic text-xs tracking-widest text-slate-500">Aguardando preenchimento dos diários para consolidar métricas.</p>
            </div>
         )}
      </div>
    </div>
  );
};

export default Monitoring;
