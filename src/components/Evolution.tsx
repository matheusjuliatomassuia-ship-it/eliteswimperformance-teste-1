// Aba "Minha evolução" (atleta) e "Atletas" (técnico escolhe um atleta).
// Mesma tela para os dois; o técnico vê também ACWR e monotonia por semana.
import React, { useEffect, useMemo, useState } from 'react';
import { ResponsiveContainer, LineChart, Line, BarChart, Bar, XAxis, YAxis, Tooltip, Legend, CartesianGrid } from 'recharts';
import { TrendingUp, HeartPulse, BarChart3, Dumbbell, Timer, User } from 'lucide-react';
import { AthleteProfile, DailyMetric, SwimTime } from '../../types';
import { loadFeedback, loadPlans, SessionFeedback, TrainingPlan, addDays, todayStr, formatKg, formatDateBr } from '../data/trainingPlans';
import { ACWR_HIGH, MONOTONY_HIGH } from '../utils/weeklyLoad';
import {
  PERIOD_WEEKS, DEFAULT_WEEKS, readinessSeries, weeklySeries, gymExercises, gymSeries, timeSummaries,
} from '../utils/evolution';

interface EvolutionProps {
  isCoach: boolean;
  userId: string;
  athletes: AthleteProfile[];   // técnico: atletas das equipes dele
  metrics: DailyMetric[];
  times: SwimTime[];
  onOpenTimes: () => void;      // abre a aba Tempos
}

const card = 'bg-surface border border-white/5 rounded-3xl p-4 md:p-6';
const title = 'text-sm font-black text-white uppercase italic tracking-widest flex items-center';
const note = 'text-[12px] text-slate-400';
const tooltipStyle = { backgroundColor: '#0f172a', borderRadius: '12px', border: '1px solid rgba(14,165,233,0.2)', fontSize: '12px' };
const axis = { stroke: '#475569', tick: { fontSize: 12 } };

const fmtNum = (n: number) => n.toLocaleString('pt-BR');
const fmtSec = (s: number) => s.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const Empty: React.FC<{ text: string }> = ({ text }) => (
  <p className="text-sm text-slate-400 py-8 text-center">{text}</p>
);

const Evolution: React.FC<EvolutionProps> = ({ isCoach, userId, athletes, metrics, times, onOpenTimes }) => {
  const [feedback, setFeedback] = useState<SessionFeedback[]>([]);
  const [plans, setPlans] = useState<TrainingPlan[]>([]);
  const [loading, setLoading] = useState(true);
  const [weeks, setWeeks] = useState(DEFAULT_WEEKS);
  const [exercise, setExercise] = useState('');

  // Técnico: lista sem repetidos (o atleta pode estar em mais de uma equipe)
  const athleteList = useMemo(() => {
    const seen = new Map<string, AthleteProfile>();
    athletes.forEach((a) => { if (!seen.has(a.id)) seen.set(a.id, a); });
    return [...seen.values()].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
  }, [athletes]);
  const [selectedId, setSelectedId] = useState('');
  const athleteId = isCoach ? (selectedId || athleteList[0]?.id || '') : userId;

  useEffect(() => {
    let alive = true;
    Promise.all([loadFeedback(), loadPlans()]).then(([f, p]) => {
      if (!alive) return;
      setFeedback(f);
      setPlans(p);
      setLoading(false);
    });
    return () => { alive = false; };
  }, []);

  const today = todayStr();
  const from = addDays(today, -(weeks * 7 - 1));

  const readiness = useMemo(() => readinessSeries(metrics, athleteId, from, today), [metrics, athleteId, from, today]);
  const weekly = useMemo(() => weeklySeries(feedback, plans, athleteId, today, weeks), [feedback, plans, athleteId, today, weeks]);
  const exercises = useMemo(() => gymExercises(feedback, athleteId), [feedback, athleteId]);
  const currentExercise = exercises.includes(exercise) ? exercise : exercises[0] ?? '';
  const gym = useMemo(
    () => (currentExercise ? gymSeries(feedback, athleteId, currentExercise, from, today) : null),
    [feedback, athleteId, currentExercise, from, today],
  );
  const timeRows = useMemo(() => timeSummaries(times, athleteId), [times, athleteId]);

  const hasLoad = weekly.some((w) => w.total > 0);
  const totalMeters = weekly.reduce((a, w) => a + w.meters, 0);
  const filled = readiness.filter((r) => r.score != null);
  const avgReadiness = filled.length ? Math.round(filled.reduce((a, r) => a + r.score!, 0) / filled.length) : null;
  const gymFirst = gym?.firstKg ?? null;
  const gymLast = gym?.lastKg ?? null;

  if (isCoach && athleteList.length === 0) {
    return <div className={card}><Empty text="Nenhum atleta nas suas equipes ainda." /></div>;
  }

  return (
    <div className="space-y-6">
      {/* Cabeçalho: atleta (técnico) e período */}
      <div className={`${card} flex flex-col md:flex-row md:items-center gap-4 justify-between`}>
        <div className="flex items-center gap-3">
          <div className="p-3 bg-primary/20 rounded-xl text-primary border border-primary/20"><TrendingUp size={22} /></div>
          <div>
            <h2 className="text-xl font-black text-white italic uppercase tracking-tighter leading-none">
              {isCoach ? 'Evolução do atleta' : 'Minha evolução'}
            </h2>
            <p className={`${note} mt-1`}>Últimas {weeks} semanas, até hoje</p>
          </div>
        </div>
        <div className="flex flex-col sm:flex-row gap-3">
          {isCoach && (
            <label className="flex items-center gap-2 bg-slate-900 border border-white/10 rounded-xl px-3 py-2">
              <User size={16} className="text-slate-400" />
              <span className="sr-only">Atleta</span>
              <select
                value={athleteId}
                onChange={(e) => setSelectedId(e.target.value)}
                className="bg-transparent text-sm font-bold text-white outline-none"
              >
                {athleteList.map((a) => <option key={a.id} value={a.id} className="bg-slate-900">{a.name}</option>)}
              </select>
            </label>
          )}
          <div className="grid grid-cols-6 sm:flex gap-1 bg-slate-900 border border-white/10 rounded-xl p-1" role="group" aria-label="Período em semanas">
            {PERIOD_WEEKS.map((w) => (
              <button
                key={w}
                type="button"
                aria-pressed={weeks === w}
                onClick={() => setWeeks(w)}
                className={`px-1 sm:px-3 py-1.5 rounded-lg text-[12px] font-black whitespace-nowrap transition-all ${weeks === w ? 'bg-primary text-white' : 'text-slate-400 hover:text-white'}`}
              >
                {w} sem
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* 1. Prontidão */}
      <section className={card}>
        <h3 className={title}><HeartPulse size={18} className="mr-2 text-rose-400" /> Prontidão</h3>
        <p className={`${note} mt-1 mb-4`}>
          Nota do diário (0 a 100) e o seu normal (média dos 14 dias anteriores). O que importa é ficar perto do normal, não chegar a 100.
          {avgReadiness != null && <> Média no período: <strong className="text-white">{avgReadiness}</strong> ({filled.length} {filled.length === 1 ? 'diário' : 'diários'}).</>}
        </p>
        {filled.length === 0 ? (
          <Empty text="Nenhum diário neste período." />
        ) : (
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={readiness} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="label" {...axis} minTickGap={16} />
                <YAxis domain={[0, 100]} {...axis} />
                <Tooltip contentStyle={tooltipStyle} />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Line type="monotone" dataKey="score" name="Nota do dia" stroke="#38bdf8" strokeWidth={2} dot={{ r: 3 }} connectNulls />
                <Line type="monotone" dataKey="normal" name="Normal" stroke="#94a3b8" strokeDasharray="5 5" dot={false} connectNulls />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </section>

      {/* 2. Carga por semana */}
      <section className={card}>
        <h3 className={title}><BarChart3 size={18} className="mr-2 text-primary" /> Carga por semana</h3>
        <p className={`${note} mt-1 mb-4`}>
          Carga = esforço (PSE) × minutos de cada treino feito, somada em blocos de 7 dias.
          {totalMeters > 0 && <> Metragem no período: <strong className="text-white">{fmtNum(totalMeters)} m</strong>.</>}
        </p>
        {loading ? (
          <Empty text="Carregando treinos..." />
        ) : !hasLoad ? (
          <Empty text="Nenhum treino respondido neste período." />
        ) : (
          <>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={weekly} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                  <XAxis dataKey="label" {...axis} />
                  <YAxis {...axis} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Bar dataKey="water" name="Água" stackId="c" fill="#0ea5e9" />
                  <Bar dataKey="dry" name="Seco" stackId="c" fill="#f59e0b" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div className="overflow-x-auto mt-4">
              <table className="w-full text-[12px] text-left">
                <thead className="text-slate-400 uppercase">
                  <tr>
                    <th className="py-2 pr-3">Semana</th>
                    <th className="py-2 pr-3">Treinos</th>
                    <th className="py-2 pr-3">Carga</th>
                    <th className="py-2 pr-3">Metragem</th>
                    {isCoach && <th className="py-2 pr-3">ACWR</th>}
                    {isCoach && <th className="py-2 pr-3">Monotonia</th>}
                  </tr>
                </thead>
                <tbody className="text-slate-200">
                  {[...weekly].reverse().map((w) => (
                    <tr key={w.end} className="border-t border-white/5">
                      <td className="py-2 pr-3 whitespace-nowrap">{w.label}</td>
                      <td className="py-2 pr-3">{w.sessions}</td>
                      <td className="py-2 pr-3 font-bold">{fmtNum(w.total)}</td>
                      <td className="py-2 pr-3">{w.meters ? `${fmtNum(w.meters)} m` : '—'}</td>
                      {isCoach && (
                        <td className={`py-2 pr-3 ${w.acwr != null && w.acwr > ACWR_HIGH ? 'text-red-400 font-bold' : ''}`}>
                          {w.acwr != null ? w.acwr.toLocaleString('pt-BR') : '—'}
                        </td>
                      )}
                      {isCoach && (
                        <td className={`py-2 pr-3 ${w.monotony != null && w.monotony > MONOTONY_HIGH ? 'text-amber-300 font-bold' : ''}`}>
                          {w.monotony == null ? '—' : w.monotony >= 10 ? '10+' : w.monotony.toLocaleString('pt-BR')}
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
              {isCoach && (
                <p className={`${note} mt-2`}>
                  ACWR e monotonia de cada semana (só o técnico vê). ACWR acima de 1,5 = subiu rápido; monotonia acima de 2 = semana sem dias leves.
                </p>
              )}
            </div>
          </>
        )}
      </section>

      {/* 3. Pesos da academia */}
      <section className={card}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h3 className={title}><Dumbbell size={18} className="mr-2 text-amber-400" /> Pesos da academia</h3>
          {exercises.length > 0 && (
            <select
              value={currentExercise}
              onChange={(e) => setExercise(e.target.value)}
              aria-label="Exercício"
              className="bg-slate-900 border border-white/10 rounded-xl px-3 py-2 text-sm font-bold text-white"
            >
              {exercises.map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
          )}
        </div>
        {loading ? (
          <Empty text="Carregando treinos..." />
        ) : exercises.length === 0 ? (
          <Empty text="Nenhum peso registrado na academia ainda." />
        ) : !gym || gymLast == null ? (
          <Empty text="Nenhum peso deste exercício no período." />
        ) : (
          <>
            <p className={`${note} mt-1 mb-4`}>
              {gymFirst === gymLast
                ? <>Mesmo peso no período: <strong className="text-white">{formatKg(gymLast!)}</strong>.</>
                : <>{formatKg(gymFirst!)} → <strong className="text-white">{formatKg(gymLast!)}</strong> ({gymLast! > gymFirst! ? '+' : ''}{fmtNum(gymLast! - gymFirst!)} kg no período).</>}
            </p>
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={gym.points} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                  <XAxis dataKey="label" {...axis} minTickGap={16} />
                  <YAxis domain={['dataMin - 5', 'dataMax + 5']} unit=" kg" {...axis} />
                  <Tooltip contentStyle={tooltipStyle} formatter={(v: number | null | undefined) => (v == null ? '—' : formatKg(v))} />
                  <Line
                    type="stepAfter"
                    dataKey="kg"
                    name="Peso"
                    stroke="#f59e0b"
                    strokeWidth={2}
                    isAnimationActive={false}
                    dot={(p: any) => (p.payload.changed ? <circle key={p.key} cx={p.cx} cy={p.cy} r={4} fill="#f59e0b" /> : <g key={p.key} />)}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </>
        )}
      </section>

      {/* 4. Tempos */}
      <section className={card}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <h3 className={title}><Timer size={18} className="mr-2 text-emerald-400" /> Tempos</h3>
          <button
            type="button"
            onClick={onOpenTimes}
            className="px-4 py-2 rounded-xl border border-primary/40 text-primary text-[12px] font-black uppercase italic tracking-widest hover:bg-primary/10"
          >
            Ver gráfico por prova
          </button>
        </div>
        {timeRows.length === 0 ? (
          <Empty text="Nenhum tempo registrado ainda." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-[12px] text-left">
              <thead className="text-slate-400 uppercase">
                <tr>
                  <th className="py-2 pr-3">Prova</th>
                  <th className="py-2 pr-3">Melhor tempo</th>
                  <th className="py-2 pr-3">Desde o 1º</th>
                </tr>
              </thead>
              <tbody className="text-slate-200">
                {timeRows.map((t) => (
                  <tr key={t.key} className="border-t border-white/5">
                    <td className="py-2 pr-3">
                      <span className="font-bold whitespace-nowrap">{t.event}</span>
                      <span className="block text-slate-400">piscina {t.course}</span>
                    </td>
                    <td className="py-2 pr-3">
                      <span className="font-mono text-white">{t.best.time}</span>
                      <span className="block text-slate-400 whitespace-nowrap">{formatDateBr(t.best.date)}</span>
                    </td>
                    <td className={`py-2 pr-3 ${t.improvement > 0 ? 'text-emerald-400 font-bold' : 'text-slate-400'}`}>
                      {t.count < 2 ? '1 registro' : t.improvement > 0 ? `−${fmtSec(t.improvement)} s` : 'sem melhora ainda'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};

export default Evolution;
