// Registros por atleta (tabela athlete_records), uma linha por registro:
// avaliações físicas ('assessment'), composição corporal ('body') e
// análises de vídeo ('biomechanics').
// O atleta lê os dele; o técnico lê e grava os dos atletas da equipe (regras do banco).
import { supabase } from '../supabaseSync';

export type RecordKind = 'assessment' | 'body' | 'biomechanics';

export interface AthleteRecord<T> {
  id: string;
  athleteId: string;
  date: string;   // AAAA-MM-DD
  data: T;
}

const fail = (context: string, message: string) => console.error(`[SwimPerformance] ${context}:`, message);

export async function loadRecords<T>(kind: RecordKind): Promise<AthleteRecord<T>[] | null> {
  const { data, error } = await supabase
    .from('athlete_records')
    .select('id, athlete_id, record_date, data')
    .eq('kind', kind)
    .order('record_date', { ascending: false });
  if (error) {
    fail(`Erro ao carregar ${kind}`, error.message);
    return null;
  }
  return (data ?? []).map((r: any) => ({ id: r.id, athleteId: r.athlete_id, date: r.record_date || '', data: r.data || {} }));
}

// Devolve o id criado, ou null se não salvou
export async function addRecord<T>(kind: RecordKind, athleteId: string, date: string, data: T): Promise<string | null> {
  const { data: rows, error } = await supabase
    .from('athlete_records')
    .insert({ athlete_id: athleteId, kind, record_date: date, data })
    .select('id');
  if (error || !rows || rows.length === 0) {
    fail(`Erro ao salvar ${kind}`, error?.message || 'nenhuma linha criada');
    return null;
  }
  return rows[0].id;
}

export async function updateRecord<T>(id: string, date: string, data: T): Promise<string | null> {
  const { data: rows, error } = await supabase
    .from('athlete_records')
    .update({ record_date: date, data })
    .eq('id', id)
    .select('id');
  if (error || !rows || rows.length === 0) {
    fail('Erro ao editar registro', error?.message || 'nenhuma linha alterada');
    return 'Não foi possível salvar.';
  }
  return null;
}

export async function deleteRecord(id: string): Promise<string | null> {
  const { data, error } = await supabase.from('athlete_records').delete().eq('id', id).select('id');
  if (error || !data || data.length === 0) {
    fail('Erro ao apagar registro', error?.message || 'nenhuma linha apagada');
    return 'Não foi possível apagar.';
  }
  return null;
}
