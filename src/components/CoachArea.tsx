
import React, { useEffect, useMemo, useState } from 'react';
import { DailyMetric, AthleteProfile } from '../../types';
import { URINE_COLORS, categoryName } from '../../constants';
import { Activity, HeartPulse, Flame, Thermometer, ClipboardX, User, Users, LayoutGrid, Layers, MessageSquare, Dumbbell } from 'lucide-react';
import { loadCoachTeams, CoachTeam } from '../data/teams';
import {
  loadPlans, loadFeedback, sessionsOn, sessionLoad, addDays, todayStr,
  PLAN_KINDS, PlanKind, TrainingPlan, SessionFeedback,
} from '../data/trainingPlans';

interface CoachAreaProps { metrics: DailyMetric[]; athletes?: AthleteProfile[]; coachId: string; }

// Treino de um atleta no dia escolhido (vem das respostas por sessão)
interface AthleteTrainingDay {
  planned: number;      // sessões previstas (ou respondidas) no dia
  done: number;         // sessões feitas
  skipped: number;      // sessões marcadas como "não fiz"
  load: number;         // soma de PSE × minutos reais
  pse: number | null;   // PSE médio = carga ÷ minutos
  psr: number | null;   // média do PSR informado
  weekLoad: number;     // carga dos últimos 7 dias (até o dia escolhido)
}

const CoachArea: React.FC<CoachAreaProps> = ({ metrics, athletes = [], coachId }) => {
  // Data de hoje no fuso do aparelho (toISOString usaria o horário de Londres)
  const [selectedDate, setSelectedDate] = useState(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  });
  const [viewMode, setViewMode] = useState<'athletes' | 'team'>('athletes');
  const [kindFilter, setKindFilter] = useState<'all' | PlanKind>('all');

  // Equipes, planos e respostas de treino (carga = PSE × minutos reais)
  const [teams, setTeams] = useState<CoachTeam[]>([]);
  const [plans, setPlans] = useState<TrainingPlan[]>([]);
  const [feedback, setFeedback] = useState<SessionFeedback[]>([]);
  useEffect(() => {
    let alive = true;
    (async () => {
      const [t, p, f] = await Promise.all([loadCoachTeams(coachId), loadPlans(), loadFeedback()]);
      if (!alive) return;
      setTeams(t);
      setPlans(p);
      setFeedback(f);
    })();
    return () => { alive = false; };
  }, [coachId, athletes]);
  
  const getPositiveColor = (v: number) => { 
    if (v === 0) return 'bg-slate-100 text-slate-300'; 
    if (v <= 4) return 'bg-red-500 text-white'; 
    if (v <= 6) return 'bg-yellow-400 text-slate-800'; 
    return 'bg-emerald-500 text-white'; 
  };
  
  const getNegativeColor = (v: number) => { 
    if (v === 0) return 'bg-slate-100 text-slate-300'; 
    if (v <= 3) return 'bg-emerald-500 text-white'; 
    if (v <= 6) return 'bg-yellow-400 text-slate-800'; 
    return 'bg-red-500 text-white'; 
  };

  const stats = useMemo(() => {
    const rawDayMetrics = metrics.filter(m => m.date === selectedDate);
    // Assegura unicidade por atleta no dia
    const dayMetrics = Array.from(new Map(rawDayMetrics.map(m => [m.athleteId, m])).values());
    const respondersIds = dayMetrics.map(m => m.athleteId);
    
    const pendingAthletes = athletes.filter(a => !respondersIds.includes(a.id)).map(a => a.name);
    
    const painAlerts = dayMetrics.filter(m => m.soreness > 7 || (m.painInfo && m.painInfo.intensity > 5)).map(m => ({
      name: athletes.find(a => a.id === m.athleteId)?.name || 'Atleta',
      location: m.painInfo?.location || 'Geral',
      level: m.painInfo?.intensity || m.soreness
    }));

    const menstrualAlerts = dayMetrics.filter(m => m.menstrualInfo?.active).map(m => ({
      name: athletes.find(a => a.id === m.athleteId)?.name || 'Atleta',
      info: m.menstrualInfo
    }));

    const teamAverages = dayMetrics.length > 0 ? {
      fatigue: dayMetrics.reduce((acc, m) => acc + (m.fatigue || 0), 0) / dayMetrics.length,
      stress: dayMetrics.reduce((acc, m) => acc + (m.stress || 0), 0) / dayMetrics.length,
      mood: dayMetrics.reduce((acc, m) => acc + (m.mood || 0), 0) / dayMetrics.length,
      soreness: dayMetrics.reduce((acc, m) => acc + (m.soreness || 0), 0) / dayMetrics.length,
      sleep: dayMetrics.reduce((acc, m) => acc + (m.sleepHours || 0), 0) / dayMetrics.length,
      urine: dayMetrics.reduce((acc, m) => acc + (m.urineColor || 0), 0) / dayMetrics.length,
    } : null;

    return { pendingAthletes, painAlerts, menstrualAlerts, dayMetrics, teamAverages };
  }, [metrics, athletes, selectedDate]);

  // Deduplicar atletas para evitar erros de chave duplicada
  const uniqueAthletes = useMemo(() => {
    return Array.from(new Map(athletes.map(a => [a.id, a])).values());
  }, [athletes]);

  // Carga de treino por atleta no dia escolhido + alerta de treinos sem resposta
  const training = useMemo(() => {
    const kindOf = new Map(plans.map(p => [p.id, p.kind]));
    const matches = (planId: string) => kindFilter === 'all' || kindOf.get(planId) === kindFilter;
    const weekStart = addDays(selectedDate, -6);
    const isFuture = selectedDate > todayStr();

    const rows = new Map<string, AthleteTrainingDay>();
    const unanswered: { name: string; title: string; time: string | null }[] = [];

    for (const a of uniqueAthletes) {
      // Equipes e grupos do atleta decidem quais planos são dele
      const ctx = {
        athleteId: a.id,
        teamIds: new Set(teams.filter(t => t.athletes.some(x => x.id === a.id)).map(t => t.id)),
        groupIds: new Set(teams.flatMap(t => t.groups).filter(g => g.athleteIds.includes(a.id)).map(g => g.id)),
      };
      const dayPlans = sessionsOn(plans, ctx, selectedDate);
      const myFeedback = feedback.filter(f => f.athleteId === a.id);
      const dayFeedback = myFeedback.filter(f => f.sessionDate === selectedDate);

      // Alerta (todos os tipos): sessão prevista e ainda sem resposta
      if (!isFuture) {
        for (const p of dayPlans) {
          if (!dayFeedback.some(f => f.planId === p.id)) {
            unanswered.push({ name: a.name, title: p.title || p.kind, time: p.startTime });
          }
        }
      }

      // Colunas da tabela (respeitam o filtro de tipo)
      const answered = dayFeedback.filter(f => matches(f.planId));
      const planIds = new Set([...dayPlans.filter(p => matches(p.id)).map(p => p.id), ...answered.map(f => f.planId)]);
      const done = answered.filter(f => f.completed);
      const load = done.reduce((acc, f) => acc + sessionLoad(f), 0);
      const minutes = done.reduce((acc, f) => acc + (f.rpe != null && f.actualMinutes != null ? f.actualMinutes : 0), 0);
      const psrValues = done.filter(f => f.psr != null).map(f => f.psr as number);
      const weekLoad = myFeedback
        .filter(f => matches(f.planId) && f.sessionDate >= weekStart && f.sessionDate <= selectedDate)
        .reduce((acc, f) => acc + sessionLoad(f), 0);

      rows.set(a.id, {
        planned: planIds.size,
        done: done.length,
        skipped: answered.length - done.length,
        load,
        pse: minutes > 0 ? load / minutes : null,
        psr: psrValues.length > 0 ? psrValues.reduce((x, y) => x + y, 0) / psrValues.length : null,
        weekLoad,
      });
    }

    // Média da equipe: carga e PSE só de quem treinou; carga 7 dias de todos
    const list = [...rows.values()];
    const trained = list.filter(r => r.done > 0);
    const sumLoad = trained.reduce((acc, r) => acc + r.load, 0);
    const sumMinutes = trained.reduce((acc, r) => acc + (r.pse ? r.load / r.pse : 0), 0);
    const psrList = list.filter(r => r.psr != null).map(r => r.psr as number);
    const team = {
      planned: list.reduce((acc, r) => acc + r.planned, 0),
      done: list.reduce((acc, r) => acc + r.done, 0),
      load: trained.length > 0 ? sumLoad / trained.length : null,
      pse: sumMinutes > 0 ? sumLoad / sumMinutes : null,
      psr: psrList.length > 0 ? psrList.reduce((x, y) => x + y, 0) / psrList.length : null,
      weekLoad: list.length > 0 ? list.reduce((acc, r) => acc + r.weekLoad, 0) / list.length : null,
    };

    return { rows, unanswered, team, isFuture };
  }, [plans, feedback, teams, uniqueAthletes, selectedDate, kindFilter]);

  return (
    <div className="space-y-6 animate-in fade-in pb-16">
      {/* HEADER CARD */}
      <div className="hud-card p-6 rounded-2xl border border-white/5 flex flex-col md:flex-row justify-between items-center gap-6 shadow-2xl relative overflow-hidden">
         <div className="absolute top-0 left-0 w-1 h-full bg-primary"></div>
         <div className="flex items-center gap-4">
            <div className="p-3 bg-primary/20 rounded-2xl text-primary border border-primary/30 shadow-inner"><Activity size={24} /></div>
            <div>
               <h2 className="text-xl font-black text-white uppercase italic tracking-widest leading-none">Gestão da Equipe</h2>
               <p className="text-[12px] text-slate-500 font-mono uppercase mt-1 tracking-widest">Diários, treinos e alertas do dia</p>
            </div>
         </div>
         <div className="flex flex-wrap items-center justify-center gap-4">
            <div className="hidden lg:block text-right">
               <p className="text-[12px] font-black text-slate-500 uppercase tracking-widest italic">Carga Média do Dia</p>
               <p className="text-xl font-black text-primary italic font-mono">{training.team.load != null ? Math.round(training.team.load) : '---'}</p>
            </div>
            
            <div className="flex flex-wrap bg-slate-950 p-1 rounded-xl border border-white/10 shadow-inner" title="Filtra as colunas de treino da tabela">
               {(['all', ...PLAN_KINDS] as const).map(k => (
                 <button key={k} onClick={() => setKindFilter(k)} className={`px-3 py-2 text-[12px] font-black rounded-lg transition-all uppercase ${kindFilter === k ? 'bg-primary text-white shadow-lg' : 'text-slate-500 hover:text-white'}`}>
                   {k === 'all' ? 'Todos' : k}
                 </button>
               ))}
            </div>

            <div className="flex gap-3 bg-black/40 p-2 rounded-xl border border-white/5 shadow-inner">
               <input type="date" value={selectedDate} onChange={(e) => setSelectedDate(e.target.value)} className="bg-transparent text-primary font-black uppercase text-xs outline-none px-4" />
            </div>
         </div>
      </div>

      {/* ALERT CARDS */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
         <div className={`p-4 rounded-2xl border transition-all ${stats.painAlerts.length > 0 ? 'bg-danger/10 border-danger/30 shadow-[0_0_20px_rgba(239,68,68,0.1)]' : 'bg-white/5 border-white/5 opacity-40'}`}>
            <div className="flex items-center justify-between mb-3">
               <div className="flex items-center gap-2"><Flame size={18} className="text-danger" /><h3 className="text-[12px] font-black text-white uppercase italic">Dor Muscular Elevada</h3></div>
               <span className="text-[12px] font-mono text-danger font-bold">{stats.painAlerts.length}</span>
            </div>
            <div className="space-y-1 max-h-[80px] overflow-y-auto">
               {stats.painAlerts.length > 0 ? stats.painAlerts.map((a, i) => (
                 <p key={i} className="text-[12px] text-slate-300 font-bold uppercase truncate">• {a.name} ({a.location} - {a.level}/10)</p>
               )) : <p className="text-[12px] text-slate-600 italic">Nenhum reporte crítico</p>}
            </div>
         </div>

         <div className={`p-4 rounded-2xl border transition-all ${stats.menstrualAlerts.length > 0 ? 'bg-pink-500/10 border-pink-500/30 shadow-[0_0_20px_rgba(236,72,153,0.1)]' : 'bg-white/5 border-white/5 opacity-40'}`}>
            <div className="flex items-center justify-between mb-3">
               <div className="flex items-center gap-2"><Thermometer size={18} className="text-pink-400" /><h3 className="text-[12px] font-black text-white uppercase italic">Ciclo Menstrual Ativo</h3></div>
               <span className="text-[12px] font-mono text-pink-400 font-bold">{stats.menstrualAlerts.length}</span>
            </div>
            <div className="space-y-1 max-h-[80px] overflow-y-auto">
               {stats.menstrualAlerts.length > 0 ? stats.menstrualAlerts.map((a, i) => (
                 <p key={i} className="text-[12px] text-slate-300 font-bold uppercase truncate">• {a.name} (Fluxo {a.info?.flow})</p>
               )) : <p className="text-[12px] text-slate-600 italic">Nenhum reporte ativo</p>}
            </div>
         </div>

         <div className={`p-4 rounded-2xl border transition-all ${stats.pendingAthletes.length > 0 ? 'bg-amber-500/10 border-amber-500/30' : 'bg-success/10 border-success/30 opacity-40'}`}>
            <div className="flex items-center justify-between mb-3">
               <div className="flex items-center gap-2"><ClipboardX size={18} className="text-amber-400" /><h3 className="text-[12px] font-black text-white uppercase italic">Diários Pendentes</h3></div>
               <span className="text-[12px] font-mono text-amber-400 font-bold">{stats.pendingAthletes.length}</span>
            </div>
            <div className="space-y-1 max-h-[80px] overflow-y-auto">
               {stats.pendingAthletes.length > 0 ? stats.pendingAthletes.map((name, i) => (
                 <p key={i} className="text-[12px] text-slate-300 font-bold uppercase truncate">• {name}</p>
               )) : <p className="text-[12px] text-emerald-500 font-black italic uppercase">Todos preencheram!</p>}
            </div>
         </div>

         <div className={`p-4 rounded-2xl border transition-all ${training.unanswered.length > 0 ? 'bg-amber-500/10 border-amber-500/30' : 'bg-white/5 border-white/5 opacity-40'}`}>
            <div className="flex items-center justify-between mb-3">
               <div className="flex items-center gap-2"><Dumbbell size={18} className="text-amber-400" /><h3 className="text-[12px] font-black text-white uppercase italic">Treinos sem Resposta</h3></div>
               <span className="text-[12px] font-mono text-amber-400 font-bold">{training.unanswered.length}</span>
            </div>
            <div className="space-y-1 max-h-[80px] overflow-y-auto">
               {training.isFuture ? (
                 <p className="text-[12px] text-slate-600 italic">Dia futuro: ainda não há respostas</p>
               ) : training.unanswered.length > 0 ? training.unanswered.map((u, i) => (
                 <p key={i} className="text-[12px] text-slate-300 font-bold uppercase truncate">• {u.name} ({u.title}{u.time ? ` ${u.time}` : ''})</p>
               )) : <p className="text-[12px] text-slate-600 italic">Todos os treinos respondidos</p>}
            </div>
         </div>
      </div>

      {/* CONSOLIDATED TELEMETRY TABLE - Matching Monitoring Style */}
      <div className="bg-white rounded-3xl border border-slate-200 overflow-hidden shadow-2xl animate-in slide-in-from-top-4">
        <div className="p-5 bg-slate-950 border-b border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <HeartPulse className="text-primary" size={24} />
            <h3 className="text-lg font-black text-white uppercase italic tracking-tighter">Resumo por atleta</h3>
          </div>
          
          <div className="flex bg-slate-900 p-1 rounded-xl border border-white/10 shadow-inner">
             <button 
               onClick={() => setViewMode('athletes')} 
               className={`flex items-center gap-2 px-6 py-2 text-[12px] font-black rounded-lg transition-all ${viewMode === 'athletes' ? 'bg-primary text-white shadow-lg' : 'text-slate-500 hover:text-slate-400'}`}
             >
               <User size={12} /> ATLETAS
             </button>
             <button 
               onClick={() => setViewMode('team')} 
               className={`flex items-center gap-2 px-6 py-2 text-[12px] font-black rounded-lg transition-all ${viewMode === 'team' ? 'bg-primary text-white shadow-lg' : 'text-slate-500 hover:text-slate-400'}`}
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
                  {viewMode === 'athletes' ? 'NADADOR' : 'EQUIPE GERAL'}
                </th>
                <th className="px-4 py-5" title="Sessões feitas / sessões previstas no dia">SESSÕES</th>
                <th className="px-4 py-5 font-black text-slate-800">CARGA {viewMode === 'athletes' ? 'DO DIA' : 'MÉDIA'}</th>
                <th className="px-4 py-5">PSE MÉDIO</th>
                <th className="px-4 py-5">PSR MÉDIO</th>
                <th className="px-4 py-5" title="Soma da carga dos últimos 7 dias, até o dia escolhido">CARGA 7 DIAS</th>
                <th className="px-4 py-5">FADIGA</th>
                <th className="px-4 py-5">ESTRESSE</th>
                <th className="px-4 py-5">HUMOR</th>
                <th className="px-4 py-5">DOR</th>
                <th className="px-4 py-5">SONO</th>
                <th className="px-6 py-5">URINA</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {viewMode === 'athletes' ? (
                uniqueAthletes.map((athlete) => {
                  const m = stats.dayMetrics.find(m => m.athleteId === athlete.id);
                  const t = training.rows.get(athlete.id);
                  return (
                    <tr key={athlete.id} className="group hover:bg-slate-50 transition-colors">
                      <td className="px-6 py-4 border-r border-slate-200 text-left sticky left-0 bg-white group-hover:bg-slate-50 z-10">
                        <div className="flex flex-col">
                           <span className="text-[12px] font-black text-slate-800 uppercase italic leading-none">{athlete.name}</span>
                           <span className="text-[12px] text-slate-400 uppercase font-mono mt-1">{categoryName(athlete.groupId)}</span>
                        </div>
                      </td>
                      <td className="px-4 py-4 font-mono font-black text-slate-700 text-[13px]">
                        {t && t.planned > 0 ? (
                          <div className="flex flex-col items-center">
                            <span>{t.done}/{t.planned}</span>
                            {t.skipped > 0 && <span className="text-[12px] text-red-500 font-bold uppercase">{t.skipped} não fez</span>}
                          </div>
                        ) : '-'}
                      </td>
                      <td className="px-4 py-4 font-mono font-black text-slate-900 text-[15px]">{t && t.done > 0 ? Math.round(t.load) : '---'}</td>
                      <td className="px-2 py-4">
                        {t && t.pse != null ? (
                          <div className={`w-10 h-8 mx-auto flex items-center justify-center rounded-lg font-black text-xs shadow-sm ${getNegativeColor(t.pse)}`}>
                            {t.pse.toFixed(1).replace('.', ',')}
                          </div>
                        ) : '-'}
                      </td>
                      <td className="px-2 py-4">
                        {t && t.psr != null ? (
                          <div className={`w-10 h-8 mx-auto flex items-center justify-center rounded-lg font-black text-xs shadow-sm ${getPositiveColor(t.psr)}`}>
                            {t.psr.toFixed(1).replace('.', ',')}
                          </div>
                        ) : '-'}
                      </td>
                      <td className="px-4 py-4 font-mono font-black text-slate-700 text-[13px]">{t && t.weekLoad > 0 ? Math.round(t.weekLoad) : '-'}</td>
                      <td className="px-2 py-4">
                        {m ? (
                          <div className={`w-10 h-8 mx-auto flex items-center justify-center rounded-lg font-black text-xs shadow-sm ${getNegativeColor(m.fatigue)}`}>
                            {m.fatigue.toFixed(1).replace('.', ',')}
                          </div>
                        ) : '-'}
                      </td>
                      <td className="px-2 py-4">
                        {m ? (
                          <div className={`w-10 h-8 mx-auto flex items-center justify-center rounded-lg font-black text-xs shadow-sm ${getNegativeColor(m.stress)}`}>
                            {m.stress.toFixed(1).replace('.', ',')}
                          </div>
                        ) : '-'}
                      </td>
                      <td className="px-2 py-4">
                        {m ? (
                          <div className={`w-10 h-8 mx-auto flex items-center justify-center rounded-lg font-black text-xs shadow-sm ${getPositiveColor(m.mood)}`}>
                            {m.mood.toFixed(1).replace('.', ',')}
                          </div>
                        ) : '-'}
                      </td>
                      <td className="px-2 py-4">
                        {m ? (
                          <div className={`w-10 h-8 mx-auto flex items-center justify-center rounded-lg font-black text-xs shadow-sm ${getNegativeColor(m.soreness)}`}>
                            {m.soreness.toFixed(1).replace('.', ',')}
                          </div>
                        ) : '-'}
                      </td>
                      <td className="px-4 py-4 font-mono font-black text-slate-700">
                        {m ? (
                          <div className="flex flex-col items-center">
                            <span className="text-[15px]">{m.sleepHours.toFixed(1).replace('.', ',')}h</span>
                            <span className="text-[12px] text-slate-400 font-bold opacity-80">
                              {m.bedtime || '--:--'} às {m.wakeTime || '--:--'}
                            </span>
                          </div>
                        ) : '-'}
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex justify-center">
                          {m ? (
                            <div className="w-5 h-5 rounded-full border border-slate-200 shadow-sm" style={{ backgroundColor: URINE_COLORS[m.urineColor - 1] || '#fff' }} title={`Nível ${m.urineColor}`}></div>
                          ) : '-'}
                        </div>
                      </td>
                    </tr>
                  );
                })
              ) : (
                (stats.teamAverages || training.team.planned > 0) ? (
                  <tr className="bg-white animate-in fade-in border-t-2 border-primary/20">
                    <td className="px-6 py-10 border-r border-slate-200 text-left sticky left-0 bg-white z-10">
                       <div className="flex items-center gap-3">
                          <Layers size={22} className="text-primary" />
                          <div>
                            <span className="text-[14px] font-black text-slate-800 uppercase italic leading-none block">MÉDIA GERAL DA EQUIPE</span>
                            <span className="text-[12px] text-slate-400 uppercase font-mono mt-1">Status do Grupo em {selectedDate}</span>
                          </div>
                       </div>
                    </td>
                    <td className="px-4 py-10 font-mono font-black text-slate-700 text-lg">
                      {training.team.planned > 0 ? `${training.team.done}/${training.team.planned}` : '-'}
                    </td>
                    <td className="px-4 py-10 font-mono font-black text-primary text-2xl italic">{training.team.load != null ? Math.round(training.team.load) : '---'}</td>
                    <td className="px-2 py-10">
                      {training.team.pse != null ? (
                        <div className={`w-14 h-12 mx-auto flex items-center justify-center rounded-xl font-black text-lg shadow-lg ${getNegativeColor(training.team.pse)}`}>
                          {training.team.pse.toFixed(1).replace('.', ',')}
                        </div>
                      ) : '-'}
                    </td>
                    <td className="px-2 py-10">
                      {training.team.psr != null ? (
                        <div className={`w-14 h-12 mx-auto flex items-center justify-center rounded-xl font-black text-lg shadow-lg ${getPositiveColor(training.team.psr)}`}>
                          {training.team.psr.toFixed(1).replace('.', ',')}
                        </div>
                      ) : '-'}
                    </td>
                    <td className="px-4 py-10 font-mono font-black text-slate-700 text-lg">
                      {training.team.weekLoad ? Math.round(training.team.weekLoad) : '-'}
                    </td>
                    {stats.teamAverages ? (
                      <>
                        <td className="px-2 py-10">
                          <div className={`w-14 h-12 mx-auto flex items-center justify-center rounded-xl font-black text-lg shadow-lg ${getNegativeColor(stats.teamAverages.fatigue)}`}>
                            {stats.teamAverages.fatigue.toFixed(1).replace('.', ',')}
                          </div>
                        </td>
                        <td className="px-2 py-10">
                          <div className={`w-14 h-12 mx-auto flex items-center justify-center rounded-xl font-black text-lg shadow-lg ${getNegativeColor(stats.teamAverages.stress)}`}>
                            {stats.teamAverages.stress.toFixed(1).replace('.', ',')}
                          </div>
                        </td>
                        <td className="px-2 py-10">
                          <div className={`w-14 h-12 mx-auto flex items-center justify-center rounded-xl font-black text-lg shadow-lg ${getPositiveColor(stats.teamAverages.mood)}`}>
                            {stats.teamAverages.mood.toFixed(1).replace('.', ',')}
                          </div>
                        </td>
                        <td className="px-2 py-10">
                          <div className={`w-14 h-12 mx-auto flex items-center justify-center rounded-xl font-black text-lg shadow-lg ${getNegativeColor(stats.teamAverages.soreness)}`}>
                            {stats.teamAverages.soreness.toFixed(1).replace('.', ',')}
                          </div>
                        </td>
                        <td className="px-4 py-10">
                           <span className="text-2xl font-black text-slate-700 italic font-mono">{stats.teamAverages.sleep.toFixed(1).replace('.', ',')}h</span>
                        </td>
                        <td className="px-6 py-10">
                          <div className="flex flex-col items-center justify-center gap-2">
                            <div className="w-10 h-10 rounded-full border-2 border-slate-200 shadow-xl" style={{ backgroundColor: URINE_COLORS[Math.round(stats.teamAverages.urine) - 1] || '#fff' }}></div>
                            <span className="text-[12px] font-black text-slate-500 uppercase">Nível {stats.teamAverages.urine.toFixed(1).replace('.', ',')}</span>
                          </div>
                        </td>
                      </>
                    ) : (
                      <td colSpan={6} className="px-4 py-10 text-slate-400 italic text-xs">Nenhum diário de bem-estar neste dia</td>
                    )}
                  </tr>
                ) : (
                  <tr>
                    <td colSpan={11} className="py-20 text-center text-slate-400 italic text-sm">
                      Nenhum dado reportado no dia {selectedDate} para calcular médias.
                    </td>
                  </tr>
                )
              )}
            </tbody>
          </table>
        </div>
        <div className="px-5 py-3 bg-slate-50 border-t border-slate-200">
          <p className="text-[12px] text-slate-500 leading-relaxed">
            <strong className="text-slate-700">Carga</strong> = PSE × minutos reais de cada sessão (método de Foster). Ela mede o quanto o treino pesou, não se o atleta está bem.
            Ex.: 60 min com PSE 3 = 180 (leve); 90 min com PSE 7 = 630 (pesado). Não existe um número certo para todos: o sinal de alerta é a carga subir muito
            em relação às semanas anteriores do próprio atleta, principalmente junto com PSR baixo ou fadiga e dor altas.
          </p>
          <p className="text-[12px] text-slate-500 mt-1">
            <strong className="text-slate-700">PSE médio</strong> = carga ÷ minutos. <strong className="text-slate-700">PSR</strong> = como o atleta terminou (0 = exausto, 10 = recuperado); não entra na conta da carga.
            As colunas de treino seguem o filtro de tipo no topo.
          </p>
        </div>
        <div className="p-3 bg-slate-900/50 flex justify-center border-t border-slate-800">
          <p className="text-[12px] text-slate-600 font-bold uppercase italic tracking-widest flex items-center gap-2">
            <LayoutGrid size={10} /> Sincronização de Telemetria v.8.5.0
          </p>
        </div>
      </div>

      {/* FEEDBACKS DO DIA */}
      {viewMode === 'athletes' && stats.dayMetrics.filter(m => m.notes).length > 0 && (
        <div className="animate-in slide-in-from-bottom-4">
          <div className="flex items-center gap-4 mb-4 px-1">
            <div className="p-2 bg-primary/10 rounded-lg text-primary shadow-sm"><MessageSquare size={18} /></div>
            <h3 className="text-sm font-black text-white uppercase italic tracking-widest">Feedbacks e Observações</h3>
            <div className="h-px bg-white/5 flex-1"></div>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {stats.dayMetrics.filter(m => m.notes).map((m, idx) => {
              const athlete = uniqueAthletes.find(a => a.id === m.athleteId);
              return (
                <div key={`${m.athleteId}_${idx}`} className="bg-slate-900/40 border border-white/5 p-5 rounded-2xl backdrop-blur-sm group hover:border-primary/30 transition-all shadow-xl">
                  <div className="flex items-center justify-between mb-3 pb-3 border-b border-white/5">
                    <span className="text-[12px] font-black text-white uppercase italic">{athlete?.name || 'Atleta'}</span>
                    <span className="text-[12px] font-mono text-slate-500 font-bold tracking-tighter uppercase">{categoryName(athlete?.groupId)}</span>
                  </div>
                  <p className="text-[12px] text-slate-300 font-medium italic leading-relaxed">
                    "{m.notes}"
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

export default CoachArea;
