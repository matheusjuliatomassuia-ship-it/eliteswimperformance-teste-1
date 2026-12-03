// Dados de exemplo usados só nos testes automatizados (npm test).
import { DailyMetric } from '../../types';
import { SessionFeedback, TrainingPlan, GymLoad, addDays } from '../data/trainingPlans';

// Diário de bem-estar; por padrão um dia "bom" (nota 80)
export function makeLog(athleteId: string, date: string, extra: Partial<DailyMetric> = {}): DailyMetric {
  return {
    athleteId, date,
    sleepHours: 8, sleepQuality: 7, mood: 7, stress: 3, fatigue: 3, soreness: 2, urineColor: 2,
    restingHeartRate: 0, rpe: 0, psr: 0, sRPE: 0,
    wellbeingSubmittedAt: `${date}T08:00:00Z`,
    ...extra,
  } as DailyMetric;
}

// Diários seguidos de "days" dias terminando em "end"
export function makeLogs(athleteId: string, end: string, days: number, extra: Partial<DailyMetric> = {}): DailyMetric[] {
  return Array.from({ length: days }, (_, i) => makeLog(athleteId, addDays(end, -(days - 1 - i)), extra));
}

export function makePlan(id: string, kind: TrainingPlan['kind'], extra: Partial<TrainingPlan> = {}): TrainingPlan {
  return {
    id, teamId: 't1', targetGroupId: null, targetAthleteId: null, kind, category: null, title: id,
    startDate: '2026-01-01', endDate: null, weekdays: [1, 2, 3, 4, 5], startTime: null,
    plannedMinutes: null, plannedVolumeM: null, content: {}, videoUrl: null, overrides: {},
    ...extra,
  };
}

let seq = 0;
// Resposta "fiz" de um treino
export function makeAnswer(
  planId: string, athleteId: string, date: string, rpe: number, minutes: number,
  extra: Partial<SessionFeedback> & { gymLoads?: GymLoad[] | null } = {},
): SessionFeedback {
  seq += 1;
  return {
    id: `f${seq}`, planId, athleteId, sessionDate: date, completed: true,
    skipReason: null, skipNote: null, rpe, psr: 5, actualMinutes: minutes, notes: null,
    gymLoads: null, submittedAt: `${date}T12:00:${String(seq % 60).padStart(2, '0')}Z`,
    ...extra,
  };
}
