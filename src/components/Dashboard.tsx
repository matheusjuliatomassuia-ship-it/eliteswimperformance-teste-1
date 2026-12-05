
import React, { useEffect, useState, useMemo } from 'react';
import { DailyMetric, AthleteProfile, Group, Competition } from '../../types';
import { XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar, Legend } from 'recharts';
import { Activity, Battery, Moon, TrendingUp, Shield, Medal, Target, Zap, Clock } from 'lucide-react';
import {
  loadFeedback, loadPlans, sessionLoad, formatDateBr, todayStr, addDays, planOccursOn,
  SessionFeedback, TrainingPlan, AthleteContext,
} from '../data/trainingPlans';
import { loadCoachTeams } from '../data/teams';
import { weeklyLoad, ACWR_HIGH } from '../utils/weeklyLoad';
import { readinessOf, readinessText, hasWellbeing, Readiness, STATUS_LABEL, STATUS_COLOR, HIGH_PAIN } from '../utils/readiness';

// Diário pendente vira alerta a partir de 1 hora antes do treino da água
const DIARY_ALERT_MINUTES = 60;
const minutesOf = (hhmm: string) => { const [h, m] = hhmm.split(':').map(Number); return h * 60 + m; };

interface DashboardProps {
  metrics: DailyMetric[];
  userRole?: string;
  userId?: string;
  athletes?: AthleteProfile[];
  groups?: Group[];
  competitions?: Competition[];
}

const Dashboard: React.FC<DashboardProps> = ({ metrics, userRole, userId, athletes = [], groups = [], competitions = [] }) => {
  const isCoach = userRole === 'Coach';

  // Respostas por sessão (para a coluna "Último treino")
  const [feedback, setFeedback] = useState<SessionFeedback[]>([]);
  useEffect(() => { loadFeedback().then(setFeedback); }, []);

  // Técnico: treinos e grupos (para saber quem tem treino da água hoje e a que horas)
  const [plans, setPlans] = useState<TrainingPlan[]>([]);
  const [contexts, setContexts] = useState<AthleteContext[]>([]);
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    loadPlans().then(setPlans); // atleta também: metragem dos treinos feitos
    if (!isCoach || !userId) return;
    loadCoachTeams(userId).then((teams) => {
      const byId = new Map<string, AthleteContext>();
      teams.forEach((t) => t.athletes.forEach((a) => {
        const ctx = byId.get(a.id) ?? { athleteId: a.id, teamIds: new Set<string>(), groupIds: new Set<string>() };
        ctx.teamIds.add(t.id);
        t.groups.filter((g) => g.athleteIds.includes(a.id)).forEach((g) => ctx.groupIds.add(g.id));
        byId.set(a.id, ctx);
      }));
      setContexts(Array.from(byId.values()));
    });
    const timer = setInterval(() => setNow(new Date()), 5 * 60 * 1000); // revê os alertas a cada 5 min
    return () => clearInterval(timer);
  }, [isCoach, userId]);

  // Alertas do dia para o técnico: prontidão abaixo do normal, dor alta e diário pendente perto do treino da água
  const alerts = useMemo(() => {
    if (!isCoach) return [];
    const day = todayStr();
    const nowMin = now.getHours() * 60 + now.getMinutes();
    return athletes.flatMap((a) => {
      const reasons: string[] = [];
      const r = readinessOf(metrics, a.id, day);
      if (r?.status === 'abaixo') reasons.push(`prontidão abaixo do normal (${r.score}; média ${r.average})`);
      if (r && r.pain >= HIGH_PAIN) reasons.push(`dor alta (${r.pain})`);
      const w = weeklyLoad(feedback, plans, a.id, day);
      if (w.acwr != null && w.acwr > ACWR_HIGH) reasons.push(`carga da semana subiu rápido (ACWR ${w.acwr.toFixed(2).replace('.', ',')})`);
      const filled = metrics.some((m) => m.athleteId === a.id && m.date === day && hasWellbeing(m));
      const ctx = contexts.find((c) => c.athleteId === a.id);
      if (!filled && ctx) {
        const waterTimes = plans
          .filter((p) => p.kind === 'Natação' && p.startTime && planOccursOn(p, ctx, day))
          .map((p) => p.startTime!)
          .sort();
        const first = waterTimes[0];
        if (first && nowMin >= minutesOf(first) - DIARY_ALERT_MINUTES) reasons.push(`diário não preenchido (treino da água às ${first})`);
      }
      return reasons.length ? [{ id: a.id, name: a.name, reasons }] : [];
    });
  }, [isCoach, athletes, metrics, plans, contexts, now, feedback]);

  // Último dia com treino feito: carga somada e PSE médio (carga ÷ minutos)
  const lastTraining = (athleteId: string) => {
    const done = feedback.filter(f => f.athleteId === athleteId && f.completed && f.rpe != null && f.actualMinutes);
    if (done.length === 0) return null;
    const lastDate = done.map(f => f.sessionDate).sort().pop()!;
    const day = done.filter(f => f.sessionDate === lastDate);
    const load = day.reduce((acc, f) => acc + sessionLoad(f), 0);
    const minutes = day.reduce((acc, f) => acc + (f.actualMinutes || 0), 0);
    return { date: lastDate, load, pse: minutes > 0 ? load / minutes : 0 };
  };
  const today = new Date(); today.setHours(0, 0, 0, 0);
  // Data AAAA-MM-DD no fuso do aparelho (new Date('2026-12-02') seria meia-noite de Londres = 21h do dia anterior aqui)
  const localDate = (s: string) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };

  const countdowns = useMemo(() => {
    const getNextComp = (priority: 'A' | 'B' | 'C') => competitions.filter(c => c.priority === priority && localDate(c.endDate) >= today).sort((a, b) => localDate(a.date).getTime() - localDate(b.date).getTime())[0];
    const calculateDays = (dateStr: string) => { const target = localDate(dateStr); target.setHours(0, 0, 0, 0); return Math.ceil((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24)); };
    const nextA = getNextComp('A'); const nextB = getNextComp('B'); const nextC = getNextComp('C');
    return {
      A: nextA ? { days: calculateDays(nextA.date), name: nextA.name, active: localDate(nextA.date) <= today && localDate(nextA.endDate) >= today } : null,
      B: nextB ? { days: calculateDays(nextB.date), name: nextB.name, active: localDate(nextB.date) <= today && localDate(nextB.endDate) >= today } : null,
      C: nextC ? { days: calculateDays(nextC.date), name: nextC.name, active: localDate(nextC.date) <= today && localDate(nextC.endDate) >= today } : null,
    };
  }, [competitions]);

  const KPICard = ({ label, val, sub, icon: Icon, colorClass, borderClass }: any) => (
    <div className={`hud-card p-6 rounded-xl border ${borderClass || 'border-white/5'} shadow-2xl relative overflow-hidden group`}>
      <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity"><Icon size={48} className="text-white" /></div>
      <div className="relative z-10">
        <div className="flex items-center gap-2 mb-4"><div className={`p-1.5 rounded bg-white/5 ${colorClass}`}><Icon size={16} className="text-white" /></div><p className="text-[12px] font-black text-slate-500 uppercase tracking-widest break-words">{label}</p></div>
        <h3 className="text-4xl font-black text-white italic tracking-tighter neon-text break-words">{val}</h3>
        {sub && <p className="text-[12px] text-primary font-mono mt-3 uppercase tracking-wider break-words">{sub}</p>}
      </div>
      <div className="absolute bottom-0 left-0 w-full h-[2px] bg-gradient-to-r from-transparent via-primary/30 to-transparent"></div>
    </div>
  );

  // Resumo do atleta, calculado com os próprios registros (sem IA)
  const summary = useMemo(() => {
    if (isCoach || !userId) return null;
    const mine = metrics.filter(m => m.athleteId === userId);
    const today = todayStr();
    const lastLog = [...mine].sort((a, b) => b.date.localeCompare(a.date))[0];
    const weekStart = addDays(today, -6);
    const week = feedback.filter(f => f.athleteId === userId && f.completed && f.sessionDate >= weekStart && f.sessionDate <= today);
    return {
      diaryToday: mine.some(m => m.date === today && hasWellbeing(m)),
      lastLog,
      readiness: readinessOf(metrics, userId),
      last: lastTraining(userId),
      weekLoad: week.reduce((acc, f) => acc + sessionLoad(f), 0),
      weekSessions: week.length,
      weekMeters: weeklyLoad(feedback, plans, userId, today).meters,
    };
  }, [isCoach, userId, metrics, feedback, plans]);

  const SummaryItem = ({ icon: Icon, label, value, detail, tone = 'text-white' }: any) => (
    <div className="bg-white/[0.03] border border-white/10 rounded-xl p-4">
      <p className="text-[12px] font-bold text-slate-400 uppercase tracking-wide flex items-center gap-2 mb-2"><Icon size={14} className="text-primary" /> {label}</p>
      <p className={`text-xl font-black ${tone}`}>{value}</p>
      {detail && <p className="text-[12px] text-slate-400 mt-1">{detail}</p>}
    </div>
  );


  // Etiqueta de status da prontidão (tabela e lista do celular)
  const statusBadge = (r: Readiness | null) => `px-2 py-1 rounded text-[12px] font-black uppercase border whitespace-nowrap ${
    !r ? 'bg-slate-800 text-slate-500 border-white/5' :
    r.status === 'abaixo' ? 'bg-danger/10 text-danger border-danger/20' :
    r.status === 'calibrando' ? 'bg-slate-800 text-slate-300 border-white/10' :
    'bg-success/10 text-success border-success/20'
  }`;

  return (
    <div className="space-y-6 animate-in fade-in">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 md:gap-6">
        {['A', 'B', 'C'].map(prio => {
          const item = (countdowns as any)[prio];
          const color = prio === 'A' ? 'border-l-danger' : prio === 'B' ? 'border-l-amber-500' : 'border-l-primary';
          return (
            <div key={prio} className={`hud-card p-4 md:p-5 rounded-2xl border-l-4 ${item?.active ? 'border-l-success animate-pulse' : color} bg-slate-900/40 relative overflow-hidden group ${item ? '' : 'hidden md:block'}`}>
               <div className="flex justify-between items-start mb-2 md:mb-4"><div className={`hidden md:block p-2 rounded-lg border ${item?.active ? 'bg-success/10 text-success border-success/20' : 'bg-white/5 text-white border-white/10'}`}>{prio === 'A' ? <Medal size={20}/> : <Target size={20}/>}</div><span className="text-[12px] font-black uppercase tracking-widest px-2 py-1 rounded border border-white/5">{item?.active ? 'ACONTECENDO AGORA' : `PRIORIDADE ${prio}`}</span></div>
               {item ? ( <> <p className="text-[12px] font-black text-slate-500 uppercase tracking-widest mb-1 italic truncate">{item.name}</p><div className="flex items-baseline gap-2"><span className={`text-3xl md:text-4xl font-black italic neon-text ${item.active ? 'text-success' : 'text-white'}`}>{item.active ? 'PISCINA' : item.days}</span>{!item.active && <span className="text-xs font-black text-slate-400 uppercase italic">DIAS</span>}</div> </> ) : ( <p className="text-xs text-slate-600 font-bold uppercase italic py-4">Sem alvos ativos</p> )}
            </div>
          );
        })}
      </div>

      {isCoach ? (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <KPICard label="Atletas Monitorados" val={athletes.length} icon={TrendingUp} colorClass="text-primary" sub="Nas suas equipes" borderClass="border-primary/20" />
            <div className={`hud-card p-6 rounded-xl border ${alerts.length ? 'border-danger/40' : 'border-success/20'} shadow-2xl`}>
              <div className="flex items-center gap-2 mb-3">
                <div className={`p-1.5 rounded bg-white/5 ${alerts.length ? 'text-danger' : 'text-success'}`}><Shield size={16} /></div>
                <p className="text-[12px] font-black text-slate-400 uppercase tracking-widest">Alertas de hoje</p>
                <span className={`ml-auto text-3xl font-black ${alerts.length ? 'text-danger' : 'text-success'}`}>{alerts.length}</span>
              </div>
              {alerts.length === 0 ? (
                <p className="text-[12px] text-slate-400">Nenhum atleta com prontidão abaixo do normal, dor alta, carga subindo rápido ou diário atrasado.</p>
              ) : (
                <ul className="space-y-2">
                  {alerts.map((al) => (
                    <li key={al.id} className="text-[13px] text-slate-200">
                      <strong className="text-white">{al.name}</strong>: {al.reasons.join(' · ')}
                    </li>
                  ))}
                </ul>
              )}
              <p className="text-[12px] text-slate-500 mt-3">Diário atrasado conta a partir de 1 hora antes do treino da água (treinos com horário). Carga "subiu rápido" = ACWR acima de 1,5 (detalhes no Monitoramento).</p>
            </div>
          </div>
          <div className="hud-card p-6 rounded-2xl border border-white/5 overflow-hidden">
            <div className="flex justify-between items-center mb-6">
              <h3 className="text-xs font-black text-white uppercase tracking-widest flex items-center"><Zap size={14} className="mr-2 text-primary" /> Status da Equipe</h3>
              <span className="text-[12px] font-mono text-slate-500 uppercase">Último diário</span>
            </div>
            {athletes.length === 0 && (
              <p className="text-sm text-slate-400">
                Nenhum atleta ainda. Crie uma equipe na aba <strong className="text-white">Equipe</strong> e passe o código de convite para os atletas.
              </p>
            )}
            {/* Celular: um cartão por atleta (a tabela fica para telas maiores) */}
            <ul className="sm:hidden divide-y divide-white/5">
              {athletes.map(a => {
                const r: Readiness | null = readinessOf(metrics, a.id);
                const last = lastTraining(a.id);
                return (
                  <li key={a.id} className="py-3 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-black text-slate-200 italic uppercase truncate">{a.name}</span>
                      <span title={r ? readinessText(r) : undefined} className={statusBadge(r)}>{!r ? 'Sem dados' : STATUS_LABEL[r.status]}</span>
                    </div>
                    <p className="text-[12px] text-slate-400">
                      Prontidão <strong className={r ? STATUS_COLOR[r.status] : 'text-slate-500'}>{r ? r.score : '---'}</strong>
                      {r && r.date !== todayStr() && ` (diário de ${formatDateBr(r.date)})`}
                    </p>
                    <p className="text-[12px] text-slate-400">
                      {last ? `Último treino: carga ${Math.round(last.load)} · PSE ${last.pse.toFixed(1).replace('.', ',')} · ${formatDateBr(last.date)}` : 'Sem respostas de treino'}
                    </p>
                  </li>
                );
              })}
            </ul>
            <div className={`${athletes.length === 0 ? 'hidden' : 'hidden sm:block'} overflow-x-auto`}>
              <table className="w-full text-sm text-left border-collapse">
                <thead>
                  <tr className="border-b border-white/5">
                    <th className="py-4 px-4 text-slate-500 font-black uppercase text-[12px] tracking-widest">Atleta</th>
                    <th className="py-4 px-4 text-slate-500 font-black uppercase text-[12px] tracking-widest text-center">Prontidão</th>
                    <th className="py-4 px-4 text-slate-500 font-black uppercase text-[12px] tracking-widest text-center whitespace-nowrap" title="Último dia com treino respondido: carga somada (PSE × minutos) e PSE médio">Último treino</th>
                    <th className="py-4 px-4 text-slate-500 font-black uppercase text-[12px] tracking-widest text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {athletes.map(a => {
                    const r: Readiness | null = readinessOf(metrics, a.id);
                    const score = r?.score ?? 0;
                    const last = lastTraining(a.id);
                    const barColor = !r ? 'bg-slate-700' : r.status === 'abaixo' ? 'bg-danger' : r.status === 'calibrando' ? 'bg-slate-400' : 'bg-success';

                    return (
                      <tr key={a.id} className="hover:bg-white/[0.02] transition-colors group">
                        <td className="py-4 px-4 font-black text-slate-300 italic uppercase tracking-tighter break-words">{a.name}</td>
                        <td className="py-4 px-4">
                          <div className="flex items-center justify-center gap-2">
                            <div className="w-16 h-1 bg-white/5 rounded-full overflow-hidden">
                              <div className={`h-full ${barColor}`} style={{ width: `${r ? score : 0}%` }}></div>
                            </div>
                            <span className={`font-mono font-bold text-xs ${r ? STATUS_COLOR[r.status] : 'text-slate-500'}`}>
                              {r ? score : '---'}
                            </span>
                          </div>
                          {r && r.date !== todayStr() && <p className="text-center text-[12px] text-slate-500">diário de {formatDateBr(r.date)}</p>}
                        </td>
                        <td className="py-4 px-4 text-center">
                          {last ? (
                            <div className="flex flex-col items-center">
                              <span className="font-mono text-[12px] font-black text-slate-200">carga {Math.round(last.load)} · PSE {last.pse.toFixed(1).replace('.', ',')}</span>
                              <span className="text-[12px] text-slate-500">{formatDateBr(last.date)}</span>
                            </div>
                          ) : (
                            <span className="font-mono text-[12px] text-slate-500">sem respostas</span>
                          )}
                        </td>
                        <td className="py-4 px-4 text-right">
                          <span title={r ? readinessText(r) : undefined} className={statusBadge(r)}>
                            {!r ? 'Sem dados' : STATUS_LABEL[r.status]}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          <div className="hud-card p-6 rounded-2xl border-l-4 border-l-primary">
            <h3 className="text-[12px] font-black text-primary uppercase tracking-widest mb-1 flex items-center"><TrendingUp size={14} className="mr-2" /> Seu resumo</h3>
            <p className="text-[12px] text-slate-400 mb-4">Calculado com o seu diário e as respostas dos treinos.</p>
            {summary && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <SummaryItem icon={Activity} label="Diário de hoje"
                  value={summary.diaryToday ? 'Preenchido' : 'Pendente'}
                  tone={summary.diaryToday ? 'text-success' : 'text-amber-400'}
                  detail={summary.diaryToday ? 'Obrigado por registrar.' : 'Preencha na aba Diário.'} />
                <SummaryItem icon={Battery} label="Prontidão"
                  value={summary.readiness ? `${summary.readiness.score} · ${STATUS_LABEL[summary.readiness.status]}` : '---'}
                  tone={summary.readiness ? STATUS_COLOR[summary.readiness.status] : 'text-slate-500'}
                  detail={summary.readiness ? `${readinessText(summary.readiness)} Diário de ${formatDateBr(summary.readiness.date)}.` : 'Nenhum diário ainda.'} />
                <SummaryItem icon={Zap} label="Último treino"
                  value={summary.last ? `Carga ${Math.round(summary.last.load).toLocaleString('pt-BR')}` : '---'}
                  detail={summary.last ? `PSE ${summary.last.pse.toFixed(1).replace('.', ',')} · ${formatDateBr(summary.last.date)}` : 'Nenhum treino respondido.'} />
                <SummaryItem icon={Clock} label="Últimos 7 dias"
                  value={`Carga ${Math.round(summary.weekLoad).toLocaleString('pt-BR')}`}
                  detail={`${summary.weekSessions} ${summary.weekSessions === 1 ? 'treino feito' : 'treinos feitos'}${summary.weekMeters ? ` · ${summary.weekMeters.toLocaleString('pt-BR')} m na água` : ''}`} />
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default Dashboard;
