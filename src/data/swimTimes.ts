// Tempos (tabela swim_times, um tempo por linha) e quadro de recordes pessoais
// (tabela athlete_records, tipo 'pb_records', uma linha por atleta).
// As regras do banco decidem o que cada um vê: o atleta, os próprios;
// o técnico, os dos atletas das suas equipes.
import { supabase } from '../supabaseSync';
import { SwimTime, Course, Stroke } from '../../types';

// Quadro de recordes: { atleta: { '25m': { prova: tempo }, '50m': { ... } } }
export type PbRecords = Record<string, Record<string, Record<string, string>>>;

interface SwimTimeRow {
  id: string;
  athlete_id: string;
  swim_date: string;
  event: string;
  stroke: string | null;
  distance: number | null;
  course: string | null;
  time_text: string;
  seconds: number;
  type: 'Treino' | 'Competição' | 'Tiro';
  meet_name: string | null;
  meet_id: string | null;
  rpe: number | null;
  psr: number | null;
}

const rowToTime = (r: SwimTimeRow): SwimTime => ({
  id: r.id,
  athleteId: r.athlete_id,
  date: r.swim_date,
  event: r.event,
  stroke: (r.stroke as Stroke) ?? Stroke.Free,
  distance: r.distance ?? 0,
  course: (r.course as Course) ?? Course.LCM,
  time: r.time_text,
  seconds: Number(r.seconds),
  type: r.type,
  meetName: r.meet_name ?? undefined,
  meetId: r.meet_id ?? undefined,
  rpe: r.rpe ?? undefined,
  psr: r.psr ?? undefined,
});

const timeToRow = (t: SwimTime, fallbackAthleteId: string) => ({
  athlete_id: t.athleteId || fallbackAthleteId,
  swim_date: t.date,
  event: t.event,
  stroke: t.stroke ?? null,
  distance: t.distance || null,
  course: t.course ?? null,
  time_text: t.time,
  seconds: t.seconds,
  type: t.type,
  meet_name: t.meetName ?? null,
  meet_id: t.meetId ?? null,
  rpe: t.rpe ?? null,
  psr: t.psr ?? null,
});

export async function loadSwimTimes(): Promise<SwimTime[]> {
  const { data, error } = await supabase
    .from('swim_times')
    .select('*')
    .order('swim_date', { ascending: true });
  if (error) {
    console.error('[SwimPerformance] Erro ao carregar tempos:', error.message);
    return [];
  }
  return (data as SwimTimeRow[]).map(rowToTime);
}

// Grava um ou mais tempos e devolve os registros salvos (com o id do banco)
export async function insertSwimTimes(
  times: SwimTime[],
  fallbackAthleteId: string,
): Promise<{ saved: SwimTime[]; error: string | null }> {
  if (times.length === 0) return { saved: [], error: null };
  const { data, error } = await supabase
    .from('swim_times')
    .insert(times.map((t) => timeToRow(t, fallbackAthleteId)))
    .select('*');
  if (error) {
    console.error('[SwimPerformance] Erro ao salvar tempos:', error.message);
    return { saved: [], error: 'Não foi possível salvar o tempo. Confira o formato (ex.: 00:56.40) e a conexão.' };
  }
  return { saved: (data as SwimTimeRow[]).map(rowToTime), error: null };
}

export async function deleteSwimTimes(ids: string[]): Promise<string | null> {
  if (ids.length === 0) return null;
  const { error } = await supabase.from('swim_times').delete().in('id', ids);
  if (error) {
    console.error('[SwimPerformance] Erro ao apagar tempo:', error.message);
    return 'Não foi possível apagar o tempo.';
  }
  return null;
}

export async function loadPbRecords(): Promise<PbRecords> {
  const { data, error } = await supabase
    .from('athlete_records')
    .select('athlete_id, data')
    .eq('kind', 'pb_records');
  if (error) {
    console.error('[SwimPerformance] Erro ao carregar recordes:', error.message);
    return {};
  }
  const result: PbRecords = {};
  (data ?? []).forEach((r: any) => {
    result[r.athlete_id] = r.data;
  });
  return result;
}

// Salva o quadro de recordes de UM atleta (atualiza a linha dele ou cria, se não existir)
export async function savePbRecords(
  athleteId: string,
  records: Record<string, Record<string, string>>,
): Promise<string | null> {
  const { data: existing, error: findError } = await supabase
    .from('athlete_records')
    .select('id')
    .eq('athlete_id', athleteId)
    .eq('kind', 'pb_records')
    .limit(1);
  if (findError) {
    console.error('[SwimPerformance] Erro ao salvar recordes:', findError.message);
    return 'Não foi possível salvar os recordes.';
  }

  const { error } =
    existing && existing.length > 0
      ? await supabase.from('athlete_records').update({ data: records }).eq('id', existing[0].id)
      : await supabase.from('athlete_records').insert({ athlete_id: athleteId, kind: 'pb_records', data: records });
  if (error) {
    console.error('[SwimPerformance] Erro ao salvar recordes:', error.message);
    return 'Não foi possível salvar os recordes.';
  }
  return null;
}
