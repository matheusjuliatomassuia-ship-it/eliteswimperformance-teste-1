// Carga semanal do atleta, a partir das respostas da aba Treino (carga = PSE × minutos).
//
// ACWR (carga aguda × crônica) = carga dos últimos 7 dias ÷ média semanal das últimas 4 semanas.
//   0,8 a 1,3: ritmo parecido com o que o atleta vem aguentando; acima de 1,5: subiu rápido;
//   abaixo de 0,8: semana bem mais leve. Só é calculado com 3 semanas de respostas.
//   É um sinal de atenção, não uma previsão de lesão.
// Monotonia (Foster) = média da carga diária ÷ desvio padrão nos 7 dias (folga conta como 0).
//   Acima de 2: semana repetitiva, sem dias leves. Strain = carga da semana × monotonia.
// Metragem = metragem prevista dos treinos de água que o atleta marcou como feitos.
import { SessionFeedback, TrainingPlan, addDays, sessionLoad, poolVolume } from '../data/trainingPlans';

export const ACWR_HIGH = 1.5;
export const ACWR_LOW = 0.8;
export const ACWR_OK_MAX = 1.3;
export const MONOTONY_HIGH = 2;
export const MONOTONY_MAX = 10;
export const MIN_HISTORY_DAYS = 21;

export type AcwrStatus = 'sem-dados' | 'baixo' | 'ok' | 'atencao' | 'alto';

export interface WeeklyLoad {
  acute: number;            // carga dos últimos 7 dias
  chronic: number | null;   // média semanal das últimas 4 semanas
  acwr: number | null;
  acwrStatus: AcwrStatus;
  monotony: number | null;
  strain: number | null;
  meters: number;           // metragem dos treinos de água feitos nos 7 dias
  sessions: number;
}

const planMeters = (p?: TrainingPlan) =>
  !p || p.kind !== 'Natação' ? 0 : p.plannedVolumeM || poolVolume(p.content.pool);

export function weeklyLoad(feedback: SessionFeedback[], plans: TrainingPlan[], athleteId: string, endDate: string): WeeklyLoad {
  const done = feedback.filter((f) => f.athleteId === athleteId && f.completed && f.sessionDate <= endDate);
  const weekStart = addDays(endDate, -6);
  const fourWeeksStart = addDays(endDate, -27);
  const week = done.filter((f) => f.sessionDate >= weekStart);

  // Carga de cada um dos 7 dias (dia sem treino = 0)
  const daily = Array.from({ length: 7 }, (_, i) => {
    const day = addDays(weekStart, i);
    return week.filter((f) => f.sessionDate === day).reduce((acc, f) => acc + sessionLoad(f), 0);
  });
  const acute = daily.reduce((a, b) => a + b, 0);

  const mean = acute / 7;
  const sd = Math.sqrt(daily.reduce((acc, v) => acc + (v - mean) ** 2, 0) / 7);
  // Todos os dias iguais (desvio 0) = monotonia máxima; limitada a 10 para não virar "infinito"
  const monotony = acute > 0 ? (sd > 0 ? Math.min(MONOTONY_MAX, mean / sd) : MONOTONY_MAX) : null;

  const firstDate = done.map((f) => f.sessionDate).sort()[0];
  const enoughHistory = !!firstDate && firstDate <= addDays(endDate, -(MIN_HISTORY_DAYS - 1));
  const chronic = enoughHistory
    ? done.filter((f) => f.sessionDate >= fourWeeksStart).reduce((acc, f) => acc + sessionLoad(f), 0) / 4
    : null;
  const acwr = chronic && chronic > 0 ? acute / chronic : null;
  const acwrStatus: AcwrStatus =
    acwr == null ? 'sem-dados' : acwr > ACWR_HIGH ? 'alto' : acwr > ACWR_OK_MAX ? 'atencao' : acwr < ACWR_LOW ? 'baixo' : 'ok';

  const meters = week.reduce((acc, f) => acc + planMeters(plans.find((p) => p.id === f.planId)), 0);

  return {
    acute: Math.round(acute),
    chronic: chronic == null ? null : Math.round(chronic),
    acwr: acwr == null ? null : Math.round(acwr * 100) / 100,
    acwrStatus,
    monotony: monotony == null ? null : Math.round(monotony * 100) / 100,
    strain: monotony == null ? null : Math.round(acute * monotony),
    meters,
    sessions: week.length,
  };
}

export const ACWR_LABEL: Record<AcwrStatus, string> = {
  'sem-dados': 'Dados insuficientes',
  baixo: 'Mais leve que o normal',
  ok: 'Parecida com o normal',
  atencao: 'Subindo',
  alto: 'Subiu rápido',
};

export const ACWR_COLOR: Record<AcwrStatus, string> = {
  'sem-dados': 'text-slate-400',
  baixo: 'text-sky-400',
  ok: 'text-emerald-400',
  atencao: 'text-amber-300',
  alto: 'text-red-400',
};
