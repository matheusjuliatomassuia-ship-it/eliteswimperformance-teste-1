// Diário do atleta na tabela daily_logs (uma linha por atleta por dia).
// As regras do banco (RLS) decidem o que cada um vê:
// o atleta recebe só os próprios registros; o técnico, os dos atletas da equipe.
import { supabase } from '../supabaseSync';
import { DailyMetric } from '../../types';
import { dailyScore } from '../utils/readiness';

interface DailyLogRow {
  id: string;
  athlete_id: string;
  log_date: string;
  bedtime: string | null;
  wake_time: string | null;
  sleep_hours: number | null;
  sleep_quality: number | null;
  mood: number | null;
  stress: number | null;
  fatigue: number | null;
  soreness: number | null;
  urine_color: number | null;
  resting_heart_rate: number | null;
  nutrition_quality: number | null;
  supplements_taken: boolean | null;
  readiness_score: number | null;
  pain_location: string | null;
  pain_intensity: number | null;
  pain_notes: string | null;
  pool_rpe: number | null;
  pool_psr: number | null;
  gym_rpe: number | null;
  gym_psr: number | null;
  aerobic_m: number | null;
  anaerobic_m: number | null;
  sprint_m: number | null;
  notes: string | null;
  wellbeing_submitted_at: string | null;
  training_submitted_at: string | null;
}

// "22:30:00" (formato do banco) -> "22:30" (formato da tela)
const toHHMM = (t: string | null) => (t ? t.slice(0, 5) : undefined);
const orNull = <T,>(v: T | undefined) => (v === undefined ? null : v);

function rowToMetric(r: DailyLogRow): DailyMetric {
  const rpe = r.pool_rpe ?? 0;
  const gymRpe = r.gym_rpe ?? 0;
  const metric: DailyMetric = {
    id: r.id,
    athleteId: r.athlete_id,
    date: r.log_date,
    readinessScore: r.readiness_score ?? undefined,
    mood: r.mood ?? 0,
    stress: r.stress ?? 0,
    sleepQuality: r.sleep_quality ?? 0,
    sleepHours: r.sleep_hours === null ? 0 : Number(r.sleep_hours),
    bedtime: toHHMM(r.bedtime),
    wakeTime: toHHMM(r.wake_time),
    restingHeartRate: r.resting_heart_rate ?? 0,
    rpe,
    psr: r.pool_psr ?? 0,
    gymRpe,
    gymPsr: r.gym_psr ?? 0,
    // Mesmo cálculo de carga usado hoje pelas telas (será revisto na etapa 4)
    sRPE: rpe * 90 + gymRpe * 60,
    poolLoad: rpe * 90,
    gymLoad: gymRpe * 60,
    trainingLoad: rpe * 90 + gymRpe * 60,
    urineColor: r.urine_color ?? 0,
    fatigue: r.fatigue ?? 0,
    soreness: r.soreness ?? 0,
    nutritionQuality: r.nutrition_quality ?? undefined,
    supplementsTaken: r.supplements_taken ?? undefined,
    intensityZones:
      r.aerobic_m !== null || r.anaerobic_m !== null || r.sprint_m !== null
        ? { aerobic: r.aerobic_m ?? 0, anaerobic: r.anaerobic_m ?? 0, sprint: r.sprint_m ?? 0 }
        : undefined,
    painInfo: {
      location: r.pain_location ?? '',
      intensity: r.pain_intensity ?? 0,
      notes: r.pain_notes ?? '',
    },
    notes: r.notes ?? '',
    wellbeingSubmittedAt: r.wellbeing_submitted_at ?? undefined,
    trainingSubmittedAt: r.training_submitted_at ?? undefined,
  };
  // Prontidão sempre recalculada pela regra atual (também nos diários antigos)
  metric.readinessScore = dailyScore(metric) ?? undefined;
  return metric;
}

export type DailyLogPart = 'wellbeing' | 'training';

// Monta só as colunas da parte enviada, para não mexer na outra parte do dia
function partToRow(m: DailyMetric, athleteId: string, part: DailyLogPart) {
  const base = {
    athlete_id: athleteId,
    log_date: m.date,
    readiness_score: orNull(m.readinessScore),
  };
  if (part === 'wellbeing') {
    return {
      ...base,
      bedtime: orNull(m.bedtime),
      wake_time: orNull(m.wakeTime),
      sleep_hours: orNull(m.sleepHours),
      sleep_quality: orNull(m.sleepQuality),
      mood: orNull(m.mood),
      stress: orNull(m.stress),
      fatigue: orNull(m.fatigue),
      soreness: orNull(m.soreness),
      urine_color: orNull(m.urineColor),
      resting_heart_rate: m.restingHeartRate || null,
      nutrition_quality: orNull(m.nutritionQuality),
      supplements_taken: orNull(m.supplementsTaken),
      pain_location: m.painInfo?.location || null,
      pain_intensity: orNull(m.painInfo?.intensity),
      pain_notes: m.painInfo?.notes || null,
      wellbeing_submitted_at: new Date().toISOString(), // o banco troca pela hora do servidor
    };
  }
  return {
    ...base,
    pool_rpe: orNull(m.rpe),
    pool_psr: orNull(m.psr),
    gym_rpe: orNull(m.gymRpe),
    gym_psr: orNull(m.gymPsr),
    aerobic_m: orNull(m.intensityZones?.aerobic),
    anaerobic_m: orNull(m.intensityZones?.anaerobic),
    sprint_m: orNull(m.intensityZones?.sprint),
    notes: m.notes || null,
    training_submitted_at: new Date().toISOString(),
  };
}

export async function loadDailyLogs(): Promise<DailyMetric[]> {
  const { data, error } = await supabase
    .from('daily_logs')
    .select('*')
    .order('log_date', { ascending: true });
  if (error) {
    console.error('[SwimPerformance] Erro ao carregar o diário:', error.message);
    return [];
  }
  return (data as DailyLogRow[]).map(rowToMetric);
}

// Envia uma parte do diário de hoje (bem-estar ou treino).
// O banco recusa reenviar uma parte já enviada e registrar outro dia que não hoje.
export async function saveDailyLog(
  metric: DailyMetric,
  athleteId: string,
  part: DailyLogPart,
): Promise<{ saved: DailyMetric | null; error: string | null }> {
  const { data, error } = await supabase
    .from('daily_logs')
    .upsert(partToRow(metric, athleteId, part), { onConflict: 'athlete_id,log_date' })
    .select('*')
    .single();
  if (error) {
    console.error('[SwimPerformance] Erro ao salvar o diário:', error.message);
    if (error.message.includes('já foi enviado')) return { saved: null, error: error.message };
    return { saved: null, error: 'Não foi possível salvar o diário. Verifique sua conexão e tente de novo.' };
  }
  return { saved: rowToMetric(data as DailyLogRow), error: null };
}
