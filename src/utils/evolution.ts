// Cálculos da aba "Minha evolução" (atleta) e "Atletas" (técnico).
// Tudo por atleta e sempre no fuso do aparelho (datas AAAA-MM-DD).
import { DailyMetric, SwimTime } from '../../types';
import { SessionFeedback, TrainingPlan, addDays, sessionLoad, poolVolume, exerciseKey } from '../data/trainingPlans';
import { dailyScore, readinessOf } from './readiness';
import { weeklyLoad } from './weeklyLoad';

export const PERIOD_WEEKS = [2, 4, 6, 8, 10, 12];
export const DEFAULT_WEEKS = 8;

// "2026-12-03" → "03/12"
export const shortDate = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}`;

// ── Prontidão: nota de cada dia com diário + o "normal" do atleta naquele dia ──
// Todos os dias do período (o gráfico respeita o espaço real entre as datas)
export function daysBetween(from: string, to: string): string[] {
  const list: string[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) list.push(d);
  return list;
}

// Um ponto por dia; dia sem diário fica vazio (score null)
export interface ReadinessPoint { date: string; label: string; score: number | null; normal: number | null }

export function readinessSeries(metrics: DailyMetric[], athleteId: string, from: string, to: string): ReadinessPoint[] {
  const byDate = new Map(
    metrics.filter((m) => m.athleteId === athleteId && dailyScore(m) != null).map((m) => [m.date, m]),
  );
  return daysBetween(from, to).map((date) => {
    const m = byDate.get(date);
    if (!m) return { date, label: shortDate(date), score: null, normal: null };
    return { date, label: shortDate(date), score: dailyScore(m)!, normal: readinessOf(metrics, athleteId, date)?.average ?? null };
  });
}

// ── Carga por semana (blocos de 7 dias terminando hoje) ──
export interface WeekPoint {
  start: string;
  end: string;
  label: string;      // "27/11–03/12"
  water: number;      // carga dos treinos de Natação
  dry: number;        // carga de Musculação, Preparação Física e Preventivo
  total: number;
  meters: number;     // metragem prevista dos treinos de água feitos
  sessions: number;
  acwr: number | null;      // só o técnico vê
  monotony: number | null;  // só o técnico vê
}

const metersOf = (p?: TrainingPlan) =>
  !p || p.kind !== 'Natação' ? 0 : p.plannedVolumeM || poolVolume(p.content.pool);

export function weeklySeries(
  feedback: SessionFeedback[], plans: TrainingPlan[], athleteId: string, today: string, weeks: number,
): WeekPoint[] {
  const done = feedback.filter((f) => f.athleteId === athleteId && f.completed);
  const planById = new Map(plans.map((p) => [p.id, p]));
  return Array.from({ length: weeks }, (_, i) => {
    const end = addDays(today, -7 * (weeks - 1 - i));
    const start = addDays(end, -6);
    const week = done.filter((f) => f.sessionDate >= start && f.sessionDate <= end);
    let water = 0, dry = 0, meters = 0;
    week.forEach((f) => {
      const plan = planById.get(f.planId);
      const load = sessionLoad(f);
      if (plan?.kind === 'Natação') water += load; else dry += load;
      meters += metersOf(plan);
    });
    const w = weeklyLoad(feedback, plans, athleteId, end);
    return {
      start, end,
      label: `${shortDate(start)}–${shortDate(end)}`,
      water: Math.round(water), dry: Math.round(dry), total: Math.round(water + dry),
      meters, sessions: week.length,
      acwr: w.acwr, monotony: w.monotony,
    };
  });
}

// ── Pesos da academia: exercícios com peso registrado e a linha de cada um ──
export function gymExercises(feedback: SessionFeedback[], athleteId: string): string[] {
  const names = new Map<string, string>();
  feedback
    .filter((f) => f.athleteId === athleteId && f.completed && f.gymLoads?.length)
    .forEach((f) => f.gymLoads!.forEach((l) => { if (!names.has(exerciseKey(l.name))) names.set(exerciseKey(l.name), l.name.trim()); }));
  return [...names.values()].sort((a, b) => a.localeCompare(b, 'pt-BR'));
}

// Um ponto por dia com o peso em uso naquele dia (só as mudanças são gravadas;
// entre uma mudança e outra vale o último peso). changed = dia em que o peso mudou.
export interface GymPoint { date: string; label: string; kg: number | null; changed: boolean }
export interface GymSeries { points: GymPoint[]; firstKg: number | null; lastKg: number | null }

export function gymSeries(feedback: SessionFeedback[], athleteId: string, name: string, from: string, today: string): GymSeries {
  const key = exerciseKey(name);
  const changes = feedback
    .filter((f) => f.athleteId === athleteId && f.completed && f.sessionDate <= today)
    .sort((a, b) => a.sessionDate.localeCompare(b.sessionDate) || a.submittedAt.localeCompare(b.submittedAt))
    .flatMap((f) => (f.gymLoads ?? []).filter((l) => exerciseKey(l.name) === key).map((l) => ({ date: f.sessionDate, kg: l.kg })));
  const before = changes.filter((c) => c.date < from);
  const inside = changes.filter((c) => c.date >= from);
  let current: number | null = before.length ? before[before.length - 1].kg : null;
  const firstKg = current ?? inside[0]?.kg ?? null;
  const points = daysBetween(from, today).map((date) => {
    const today_ = inside.filter((c) => c.date === date);
    if (today_.length) current = today_[today_.length - 1].kg; // mesmo dia com duas mudanças: vale a última
    return { date, label: shortDate(date), kg: current, changed: today_.length > 0 };
  });
  return { points, firstKg, lastKg: current };
}

// ── Tempos: melhor tempo de cada prova e quanto melhorou desde o primeiro registro ──
export interface TimeSummary {
  key: string;        // "100m Livre · 50m"
  event: string;
  course: string;
  best: SwimTime;
  first: SwimTime;
  improvement: number; // segundos (positivo = melhorou)
  count: number;
}

export function timeSummaries(times: SwimTime[], athleteId: string): TimeSummary[] {
  const groups = new Map<string, SwimTime[]>();
  times
    .filter((t) => (t.athleteId ?? athleteId) === athleteId && t.seconds > 0)
    .forEach((t) => {
      const key = `${t.event} · ${t.course}`;
      groups.set(key, [...(groups.get(key) ?? []), t]);
    });
  return [...groups.entries()]
    .map(([key, list]) => {
      const byDate = [...list].sort((a, b) => a.date.localeCompare(b.date));
      const best = list.reduce((a, b) => (b.seconds < a.seconds ? b : a));
      const first = byDate[0];
      return {
        key, event: best.event, course: best.course, best, first,
        improvement: Math.round((first.seconds - best.seconds) * 100) / 100,
        count: list.length,
      };
    })
    .sort((a, b) => a.key.localeCompare(b.key, 'pt-BR'));
}
