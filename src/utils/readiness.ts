// Prontidão do atleta (nota do dia, de 0 a 100) e comparação com o normal dele.
//
// Nota do dia = média de 6 itens do diário de bem-estar, cada um levado para 0–10:
//   horas de sono (8 h ou mais = 10; 4 h ou menos = 0), qualidade do sono, humor,
//   estresse (invertido), fadiga (invertida) e dor (invertida).
// Normal do atleta = média das notas dos últimos 14 dias (precisa de 7 diários).
// "Abaixo do normal" = a nota caiu mais do que a variação comum dele (desvio padrão,
// no mínimo 5 pontos).
import { DailyMetric } from '../../types';
import { addDays } from '../data/trainingPlans';

export const BASELINE_DAYS = 14;
export const MIN_LOGS = 7;
export const HIGH_PAIN = 7;
export const DARK_URINE = 4; // escala de 8 cores: 1 a 3 = hidratado; 4 ou mais = beber mais água

const positive = (v: number) => Math.min(10, Math.max(0, ((v - 1) / 9) * 10)); // escala 1–10 → 0–10
const inverted = (v: number) => 10 - positive(v);

export const hasWellbeing = (m: DailyMetric) => !!m.wellbeingSubmittedAt || (m.sleepQuality > 0 && m.mood > 0);

export function dailyScore(m: DailyMetric): number | null {
  if (!hasWellbeing(m)) return null;
  const sleepHours = Math.min(10, Math.max(0, ((m.sleepHours - 4) / 4) * 10));
  const items = [sleepHours, positive(m.sleepQuality), positive(m.mood), inverted(m.stress), inverted(m.fatigue), inverted(m.soreness)];
  return Math.round((items.reduce((a, b) => a + b, 0) / items.length) * 10);
}

export type ReadinessStatus = 'calibrando' | 'abaixo' | 'normal' | 'acima';

export interface Readiness {
  date: string;
  score: number;
  status: ReadinessStatus;
  average: number | null; // normal do atleta (média dos últimos 14 dias)
  diff: number | null;    // nota - normal
  logs: number;           // quantos diários entraram na média
  pain: number;
  darkUrine: boolean;
}

// Prontidão de um dia (por padrão, o último diário do atleta)
export function readinessOf(metrics: DailyMetric[], athleteId: string, date?: string): Readiness | null {
  const mine = metrics
    .filter((m) => m.athleteId === athleteId && dailyScore(m) != null)
    .sort((a, b) => a.date.localeCompare(b.date));
  const day = date ? mine.find((m) => m.date === date) : mine[mine.length - 1];
  if (!day) return null;
  const score = dailyScore(day)!;
  const from = addDays(day.date, -BASELINE_DAYS);
  const past = mine.filter((m) => m.date < day.date && m.date >= from).map((m) => dailyScore(m)!);
  const base = { date: day.date, score, logs: past.length, pain: day.soreness, darkUrine: day.urineColor >= DARK_URINE };
  if (past.length < MIN_LOGS) return { ...base, status: 'calibrando', average: null, diff: null };
  const average = past.reduce((a, b) => a + b, 0) / past.length;
  const sd = Math.sqrt(past.reduce((a, b) => a + (b - average) ** 2, 0) / past.length);
  const margin = Math.max(5, sd);
  const diff = score - average;
  const status: ReadinessStatus = diff < -margin ? 'abaixo' : diff > margin ? 'acima' : 'normal';
  return { ...base, status, average: Math.round(average), diff: Math.round(diff) };
}

export const STATUS_LABEL: Record<ReadinessStatus, string> = {
  calibrando: 'Calibrando',
  abaixo: 'Abaixo do normal',
  normal: 'Dentro do normal',
  acima: 'Acima do normal',
};

export const STATUS_COLOR: Record<ReadinessStatus, string> = {
  calibrando: 'text-slate-300',
  abaixo: 'text-red-400',
  normal: 'text-emerald-400',
  acima: 'text-sky-400',
};

// Frase curta para o atleta/técnico
export function readinessText(r: Readiness): string {
  if (r.status === 'calibrando') return `${r.logs} de ${MIN_LOGS} diários anteriores para conhecer o normal.`;
  if (r.status === 'abaixo') return `${Math.abs(r.diff!)} pontos abaixo do normal (média ${r.average}).`;
  if (r.status === 'acima') return `${r.diff} pontos acima do normal (média ${r.average}).`;
  return `Perto do normal (média ${r.average}).`;
}
