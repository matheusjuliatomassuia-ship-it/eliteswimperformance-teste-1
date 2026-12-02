// Táticas de prova (tabela strategies) e comentários (strategy_comments).
// As regras do banco decidem quem vê o quê:
//  - estratégia do técnico: o técnico e o atleta veem;
//  - estratégia do atleta: só ele, até ligar "Compartilhar com o técnico";
//  - cada um edita e apaga só o que criou; quem vê pode comentar.
import { supabase } from '../supabaseSync';

export interface StrategySplit {
  distance: number;
  time: string;         // passagem acumulada, 00:28.10 (pode ficar vazia)
  instruction: string;
}

export interface TacticalPlan {
  id: string;
  athleteId: string;
  createdBy: string;
  competitionId: string | null;
  event: string;
  targetTime: string | null;
  splits: StrategySplit[];
  focusPoints: string[];
  notes: string;
  shared: boolean;
  updatedAt: string;
}

export type TacticalPlanInput = Pick<TacticalPlan, 'athleteId' | 'competitionId' | 'event' | 'targetTime' | 'splits' | 'focusPoints' | 'notes' | 'shared'>;

export interface StrategyComment {
  id: string;
  strategyId: string;
  authorId: string;
  authorName: string;
  body: string;
  createdAt: string;
}

const fail = (context: string, message: string) => console.error(`[SwimPerformance] ${context}:`, message);

const rowToPlan = (r: any): TacticalPlan => ({
  id: r.id,
  athleteId: r.athlete_id,
  createdBy: r.created_by,
  competitionId: r.competition_id,
  event: r.event,
  targetTime: r.target_time,
  splits: Array.isArray(r.splits) ? r.splits : [],
  focusPoints: Array.isArray(r.focus_points) ? r.focus_points : [],
  notes: r.notes || '',
  shared: !!r.shared,
  updatedAt: r.updated_at,
});

const toRow = (p: TacticalPlanInput) => ({
  competition_id: p.competitionId,
  event: p.event,
  target_time: p.targetTime || null,
  splits: p.splits,
  focus_points: p.focusPoints,
  notes: p.notes.trim() || null,
  shared: p.shared,
});

export async function loadStrategies(): Promise<TacticalPlan[] | null> {
  const { data, error } = await supabase.from('strategies').select('*').order('updated_at', { ascending: false });
  if (error) {
    fail('Erro ao carregar táticas', error.message);
    return null;
  }
  return (data ?? []).map(rowToPlan);
}

export async function createStrategy(p: TacticalPlanInput): Promise<string | null> {
  const { error } = await supabase.from('strategies').insert({ athlete_id: p.athleteId, ...toRow(p) });
  if (error) {
    fail('Erro ao criar tática', error.message);
    return 'Não foi possível salvar a estratégia.';
  }
  return null;
}

export async function updateStrategy(id: string, p: TacticalPlanInput): Promise<string | null> {
  const { data, error } = await supabase.from('strategies').update(toRow(p)).eq('id', id).select('id');
  if (error || !data || data.length === 0) {
    fail('Erro ao editar tática', error?.message || 'nenhuma linha alterada');
    return 'Não foi possível salvar a estratégia.';
  }
  return null;
}

export async function setStrategyShared(id: string, shared: boolean): Promise<string | null> {
  const { data, error } = await supabase.from('strategies').update({ shared }).eq('id', id).select('id');
  if (error || !data || data.length === 0) {
    fail('Erro ao compartilhar tática', error?.message || 'nenhuma linha alterada');
    return 'Não foi possível mudar o compartilhamento.';
  }
  return null;
}

export async function deleteStrategy(id: string): Promise<string | null> {
  const { data, error } = await supabase.from('strategies').delete().eq('id', id).select('id');
  if (error || !data || data.length === 0) {
    fail('Erro ao apagar tática', error?.message || 'nenhuma linha apagada');
    return 'Não foi possível apagar a estratégia.';
  }
  return null;
}

export async function loadComments(): Promise<StrategyComment[]> {
  const { data, error } = await supabase
    .from('strategy_comments')
    .select('id, strategy_id, author_id, body, created_at, author:profiles!strategy_comments_author_id_fkey(full_name)')
    .order('created_at', { ascending: true });
  if (error) {
    fail('Erro ao carregar comentários', error.message);
    return [];
  }
  return (data ?? []).map((r: any) => ({
    id: r.id,
    strategyId: r.strategy_id,
    authorId: r.author_id,
    authorName: r.author?.full_name || 'Usuário',
    body: r.body,
    createdAt: r.created_at,
  }));
}

export async function addComment(strategyId: string, body: string): Promise<string | null> {
  const { error } = await supabase.from('strategy_comments').insert({ strategy_id: strategyId, body: body.trim() });
  if (error) {
    fail('Erro ao comentar', error.message);
    return 'Não foi possível enviar o comentário.';
  }
  return null;
}

export async function deleteComment(id: string): Promise<string | null> {
  const { data, error } = await supabase.from('strategy_comments').delete().eq('id', id).select('id');
  if (error || !data || data.length === 0) {
    fail('Erro ao apagar comentário', error?.message || 'nenhuma linha apagada');
    return 'Não foi possível apagar o comentário.';
  }
  return null;
}
