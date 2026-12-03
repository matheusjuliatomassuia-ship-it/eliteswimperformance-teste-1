// Planos de treino (training_plans), ajuste individual de dias (plan_athlete_days)
// e respostas dos atletas (session_feedback).
// As regras do banco decidem o que cada um vê e garantem que o atleta
// só responde treinos que são dele, uma vez, no dia ou no dia seguinte.
import { supabase } from '../supabaseSync';
import { PoolWorkoutStructure } from '../../types';

export type PlanKind = 'Natação' | 'Musculação' | 'Preparação Física' | 'Preventivo';
export type PlanCategory = 'Ordinário' | 'Choque' | 'Recuperativo' | 'Manutenção';
export type SkipReason = 'Lesão' | 'Doença' | 'Falta' | 'Outro';

export const PLAN_KINDS: PlanKind[] = ['Natação', 'Musculação', 'Preparação Física', 'Preventivo'];
export const PLAN_CATEGORIES: PlanCategory[] = ['Ordinário', 'Choque', 'Recuperativo', 'Manutenção'];
export const SKIP_REASONS: SkipReason[] = ['Lesão', 'Doença', 'Falta', 'Outro'];
export const WEEKDAY_LABELS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']; // 0 = domingo

export interface GymExerciseItem {
  id: string;
  name: string;
  sets: string;
  reps: string;
  rest: string;
  notes: string;
  videoUrl?: string;
}

// Conteúdo do treino: séries da água, exercícios da academia ou texto livre
export interface PlanContent {
  pool?: PoolWorkoutStructure;
  exercises?: GymExerciseItem[];
  description?: string;
  plannedRpe?: number;   // PSE prevista pelo técnico (0 a 10); não aparece para o atleta
}

// Meta de carga do plano = minutos previstos × PSE prevista (vazio se faltar um dos dois)
export const plannedLoad = (p: Pick<TrainingPlan, 'plannedMinutes' | 'content'>): number | null =>
  p.plannedMinutes && p.content.plannedRpe != null ? p.plannedMinutes * p.content.plannedRpe : null;

export interface TrainingPlan {
  id: string;
  teamId: string;
  targetGroupId: string | null;   // vazio = equipe toda
  targetAthleteId: string | null; // vazio = equipe ou grupo
  kind: PlanKind;
  category: PlanCategory | null;
  title: string;
  startDate: string;              // AAAA-MM-DD
  endDate: string | null;         // vazio = sem data final
  weekdays: number[];
  startTime: string | null;       // HH:MM
  plannedMinutes: number | null;
  plannedVolumeM: number | null;
  content: PlanContent;
  videoUrl: string | null;
  overrides: Record<string, number[]>; // ajuste individual: atleta -> dias
}

export interface SessionFeedback {
  id: string;
  planId: string;
  athleteId: string;
  sessionDate: string;
  completed: boolean;
  skipReason: SkipReason | null;
  skipNote: string | null;
  rpe: number | null;
  psr: number | null;
  actualMinutes: number | null;
  notes: string | null;
  gymLoads: GymLoad[] | null; // academia: só os pesos que mudaram desde a última vez
  submittedAt: string;
}

// ── Pesos da academia ────────────────────────────────────────────────
// Para não gravar repetido, a resposta guarda só os exercícios cujo peso
// (ou repetições) mudou. Se o atleta usou o mesmo peso da última vez,
// nada é gravado e a tela mostra o peso anterior como "igual à última vez".

export interface GymLoad {
  name: string;   // nome do exercício como estava no treino
  kg: number;
  reps?: string;  // só quando fez diferente do previsto
}

export const MAX_KG = 500;

// "Supino  Reto" e "supino reto" são o mesmo exercício
export const exerciseKey = (name: string) => name.trim().toLowerCase().replace(/\s+/g, ' ');

export interface KnownLoad { kg: number; date: string }

// Último peso de cada exercício do atleta antes de uma sessão
export function lastLoadsBefore(
  history: SessionFeedback[],
  athleteId: string,
  date: string,
  submittedBefore?: string, // mesma data: só respostas enviadas antes desta ('*' = todas, para uma resposta nova)
): Map<string, KnownLoad> {
  const known = new Map<string, KnownLoad>();
  history
    .filter((f) => f.athleteId === athleteId && f.completed && f.gymLoads?.length)
    .filter((f) => f.sessionDate < date || (f.sessionDate === date && !!submittedBefore && (submittedBefore === '*' || f.submittedAt < submittedBefore)))
    .sort((a, b) => a.sessionDate.localeCompare(b.sessionDate) || a.submittedAt.localeCompare(b.submittedAt))
    .forEach((f) => f.gymLoads!.forEach((l) => known.set(exerciseKey(l.name), { kg: l.kg, date: f.sessionDate })));
  return known;
}

export interface ExerciseResult {
  name: string;
  kg: number | null;
  reps: string;
  previousKg: number | null; // peso da vez anterior (para mostrar a evolução)
  same: boolean;             // não foi gravado: repetiu o peso da última vez
}

// Peso de cada exercício numa resposta já enviada
export function exerciseResults(plan: TrainingPlan, answer: SessionFeedback, history: SessionFeedback[]): ExerciseResult[] {
  const before = lastLoadsBefore(history, answer.athleteId, answer.sessionDate, answer.submittedAt);
  return (plan.content.exercises ?? [])
    .filter((ex) => ex.name.trim())
    .map((ex) => {
      const key = exerciseKey(ex.name);
      const saved = answer.gymLoads?.find((l) => exerciseKey(l.name) === key);
      const prev = before.get(key)?.kg ?? null;
      return {
        name: ex.name,
        kg: saved ? saved.kg : prev,
        reps: saved?.reps || ex.reps,
        previousKg: prev,
        same: !saved && prev != null,
      };
    });
}

// Mudanças de peso de um exercício ao longo do tempo (ex.: 30 → 35 → 40)
export function loadHistory(history: SessionFeedback[], athleteId: string, name: string, untilDate: string) {
  const key = exerciseKey(name);
  return history
    .filter((f) => f.athleteId === athleteId && f.completed && f.sessionDate <= untilDate)
    .sort((a, b) => a.sessionDate.localeCompare(b.sessionDate) || a.submittedAt.localeCompare(b.submittedAt))
    .flatMap((f) => (f.gymLoads ?? []).filter((l) => exerciseKey(l.name) === key).map((l) => ({ kg: l.kg, date: f.sessionDate })));
}

export const formatKg = (kg: number) => `${kg.toLocaleString('pt-BR')} kg`;

// ── Datas (sempre no fuso do aparelho) ───────────────────────────────

export const toDateStr = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export const todayStr = () => toDateStr(new Date());

export const addDays = (dateStr: string, days: number) => {
  const [y, m, d] = dateStr.split('-').map(Number);
  return toDateStr(new Date(y, m - 1, d + days));
};

export const weekdayOf = (dateStr: string) => {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, m - 1, d).getDay();
};

export const formatDateBr = (dateStr: string) => {
  const [y, m, d] = dateStr.split('-');
  return `${d}/${m}/${y}`;
};

export const isSingleDay = (p: Pick<TrainingPlan, 'startDate' | 'endDate'>) => p.endDate === p.startDate;

// Soma a metragem de todas as séries da água
export const poolVolume = (pool?: PoolWorkoutStructure) =>
  pool
    ? [...pool.warmUp, ...pool.preSet, ...pool.mainSet, ...pool.coolDown].reduce((acc, s) => acc + (Number(s.distance) || 0), 0)
    : 0;

// ── Quem tem treino em qual dia ──────────────────────────────────────

export interface AthleteContext {
  athleteId: string;
  teamIds: Set<string>;   // equipes em que o atleta está
  groupIds: Set<string>;  // grupos de treino em que o atleta está
}

// O plano é para esse atleta? (equipe toda, grupo dele ou ele mesmo)
export function planTargetsAthlete(plan: TrainingPlan, ctx: AthleteContext) {
  if (!ctx.teamIds.has(plan.teamId)) return false;
  if (plan.targetAthleteId) return plan.targetAthleteId === ctx.athleteId;
  if (plan.targetGroupId) return ctx.groupIds.has(plan.targetGroupId);
  return true;
}

// O plano acontece nesse dia para esse atleta? (período + dias da semana + ajuste individual)
export function planOccursOn(plan: TrainingPlan, ctx: AthleteContext, dateStr: string) {
  if (!planTargetsAthlete(plan, ctx)) return false;
  if (dateStr < plan.startDate) return false;
  if (plan.endDate && dateStr > plan.endDate) return false;
  const days = plan.overrides[ctx.athleteId] ?? plan.weekdays;
  return days.includes(weekdayOf(dateStr));
}

// Treinos de um atleta num dia, em ordem de horário
export function sessionsOn(plans: TrainingPlan[], ctx: AthleteContext, dateStr: string) {
  return plans
    .filter((p) => planOccursOn(p, ctx, dateStr))
    .sort((a, b) => (a.startTime || '99:99').localeCompare(b.startTime || '99:99'));
}

// O atleta ainda pode responder? (no dia do treino ou no dia seguinte)
export const canAnswer = (sessionDate: string) => {
  const today = todayStr();
  return sessionDate === today || sessionDate === addDays(today, -1);
};

// ── Banco: planos ────────────────────────────────────────────────────

const fail = (context: string, message: string) => console.error(`[SwimPerformance] ${context}:`, message);

function rowToPlan(r: any, overrides: Record<string, number[]>): TrainingPlan {
  return {
    id: r.id,
    teamId: r.team_id,
    targetGroupId: r.target_group_id,
    targetAthleteId: r.target_athlete_id,
    kind: r.kind,
    category: r.category,
    title: r.title || '',
    startDate: r.start_date,
    endDate: r.end_date,
    weekdays: (r.weekdays || []).map(Number),
    startTime: r.start_time ? String(r.start_time).slice(0, 5) : null,
    plannedMinutes: r.planned_minutes,
    plannedVolumeM: r.planned_volume_m,
    content: r.content || {},
    videoUrl: r.video_url,
    overrides,
  };
}

export async function loadPlans(): Promise<TrainingPlan[]> {
  const [plansRes, daysRes] = await Promise.all([
    supabase.from('training_plans').select('*').order('start_date', { ascending: false }),
    supabase.from('plan_athlete_days').select('plan_id, athlete_id, weekdays'),
  ]);
  if (plansRes.error) {
    fail('Erro ao carregar treinos', plansRes.error.message);
    return [];
  }
  if (daysRes.error) fail('Erro ao carregar ajustes individuais', daysRes.error.message);

  const overridesByPlan: Record<string, Record<string, number[]>> = {};
  (daysRes.data ?? []).forEach((d: any) => {
    overridesByPlan[d.plan_id] = overridesByPlan[d.plan_id] || {};
    overridesByPlan[d.plan_id][d.athlete_id] = (d.weekdays || []).map(Number);
  });
  return (plansRes.data ?? []).map((r: any) => rowToPlan(r, overridesByPlan[r.id] || {}));
}

export type PlanInput = Omit<TrainingPlan, 'id' | 'overrides'>;

const planToRow = (p: PlanInput) => ({
  team_id: p.teamId,
  target_group_id: p.targetGroupId,
  target_athlete_id: p.targetAthleteId,
  kind: p.kind,
  category: p.category,
  title: p.title.trim(),
  start_date: p.startDate,
  end_date: p.endDate,
  weekdays: p.weekdays,
  start_time: p.startTime || null,
  planned_minutes: p.plannedMinutes || null,
  planned_volume_m: p.plannedVolumeM || null,
  content: p.content,
  video_url: p.videoUrl || null,
});

export async function createPlan(p: PlanInput): Promise<string | null> {
  const { error } = await supabase.from('training_plans').insert(planToRow(p));
  if (error) {
    fail('Erro ao criar treino', error.message);
    return 'Não foi possível publicar o treino. Confira os campos e tente de novo.';
  }
  return null;
}

export async function updatePlan(id: string, p: PlanInput): Promise<string | null> {
  const { error } = await supabase.from('training_plans').update(planToRow(p)).eq('id', id);
  if (error) {
    fail('Erro ao salvar treino', error.message);
    return 'Não foi possível salvar as alterações.';
  }
  return null;
}

// Apaga o plano. O banco só deixa se nenhum atleta respondeu.
export async function deletePlan(id: string): Promise<string | null> {
  const { data, error } = await supabase.from('training_plans').delete().eq('id', id).select('id');
  if (error) {
    fail('Erro ao apagar treino', error.message);
    return 'Não foi possível apagar o treino.';
  }
  if (!data || data.length === 0) {
    return 'Este treino já tem respostas de atletas e não pode ser apagado. Use "Encerrar" para ele parar de aparecer.';
  }
  return null;
}

// Encerra um plano que se repete: ele para de aparecer depois da data escolhida
export async function endPlan(id: string, endDate: string): Promise<string | null> {
  const { error } = await supabase.from('training_plans').update({ end_date: endDate }).eq('id', id);
  if (error) {
    fail('Erro ao encerrar treino', error.message);
    return 'Não foi possível encerrar o treino.';
  }
  return null;
}

// Ajuste individual: dias diferentes só para um atleta (null = volta a seguir o plano)
export async function setAthleteDays(planId: string, athleteId: string, weekdays: number[] | null): Promise<string | null> {
  const { error } =
    weekdays === null
      ? await supabase.from('plan_athlete_days').delete().eq('plan_id', planId).eq('athlete_id', athleteId)
      : await supabase
          .from('plan_athlete_days')
          .upsert({ plan_id: planId, athlete_id: athleteId, weekdays }, { onConflict: 'plan_id,athlete_id' });
  if (error) {
    fail('Erro ao salvar ajuste individual', error.message);
    return 'Não foi possível salvar o ajuste individual.';
  }
  return null;
}

// Equipes e grupos de um atleta (decide quais treinos aparecem para ele)
export async function loadAthleteContext(athleteId: string): Promise<AthleteContext> {
  const [teamsRes, groupsRes] = await Promise.all([
    supabase.from('team_members').select('team_id').eq('athlete_id', athleteId),
    supabase.from('team_group_members').select('group_id').eq('athlete_id', athleteId),
  ]);
  if (teamsRes.error) fail('Erro ao carregar equipes do atleta', teamsRes.error.message);
  if (groupsRes.error) fail('Erro ao carregar grupos do atleta', groupsRes.error.message);
  return {
    athleteId,
    teamIds: new Set((teamsRes.data ?? []).map((r: any) => r.team_id)),
    groupIds: new Set((groupsRes.data ?? []).map((r: any) => r.group_id)),
  };
}

// ── Banco: respostas ─────────────────────────────────────────────────

const rowToFeedback = (r: any): SessionFeedback => ({
  id: r.id,
  planId: r.plan_id,
  athleteId: r.athlete_id,
  sessionDate: r.session_date,
  completed: r.completed,
  skipReason: r.skip_reason,
  skipNote: r.skip_note,
  rpe: r.rpe,
  psr: r.psr,
  actualMinutes: r.actual_minutes,
  notes: r.notes,
  gymLoads: Array.isArray(r.gym_loads) ? r.gym_loads : null,
  submittedAt: r.submitted_at,
});

export async function loadFeedback(): Promise<SessionFeedback[]> {
  const { data, error } = await supabase
    .from('session_feedback')
    .select('*')
    .order('session_date', { ascending: false });
  if (error) {
    fail('Erro ao carregar respostas', error.message);
    return [];
  }
  return (data ?? []).map(rowToFeedback);
}

export interface FeedbackInput {
  planId: string;
  sessionDate: string;
  completed: boolean;
  skipReason?: SkipReason | null;
  skipNote?: string | null;
  rpe?: number | null;
  psr?: number | null;
  actualMinutes?: number | null;
  notes?: string | null;
  gymLoads?: GymLoad[] | null;
}

export async function submitFeedback(
  athleteId: string,
  f: FeedbackInput,
): Promise<{ saved: SessionFeedback | null; error: string | null }> {
  const { data, error } = await supabase
    .from('session_feedback')
    .insert({
      plan_id: f.planId,
      athlete_id: athleteId,
      session_date: f.sessionDate,
      completed: f.completed,
      skip_reason: f.completed ? null : f.skipReason ?? null,
      skip_note: f.completed ? null : f.skipNote || null,
      rpe: f.completed ? f.rpe ?? null : null,
      psr: f.completed ? f.psr ?? null : null,
      actual_minutes: f.completed ? f.actualMinutes ?? null : null,
      notes: f.notes || null,
      gym_loads: f.completed && f.gymLoads?.length ? f.gymLoads : null,
    })
    .select('*')
    .single();
  if (error) {
    fail('Erro ao enviar resposta', error.message);
    if (error.code === '23505') return { saved: null, error: 'Você já respondeu este treino.' };
    return { saved: null, error: 'Não foi possível enviar. Treinos só podem ser respondidos no dia ou no dia seguinte.' };
  }
  return { saved: rowToFeedback(data), error: null };
}

// Carga da sessão: PSE × minutos reais (método de Foster)
export const sessionLoad = (f: Pick<SessionFeedback, 'completed' | 'rpe' | 'actualMinutes'>) =>
  f.completed && f.rpe != null && f.actualMinutes != null ? f.rpe * f.actualMinutes : 0;
