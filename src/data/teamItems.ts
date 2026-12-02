// Conteúdo simples do técnico para a equipe (tabela team_items):
// biblioteca ('resource') e mural de avisos ('announcement').
// A equipe toda lê; só o técnico da equipe cria, edita e apaga (regras do banco).
import { supabase } from '../supabaseSync';

export type SimpleItemKind = 'resource' | 'announcement';

export interface TeamItem<T> {
  id: string;
  teamId: string;
  createdAt: string;
  data: T;
}

const fail = (context: string, message: string) => console.error(`[SwimPerformance] ${context}:`, message);

export async function loadTeamItems<T>(kind: SimpleItemKind): Promise<TeamItem<T>[] | null> {
  const { data, error } = await supabase
    .from('team_items')
    .select('id, team_id, data, created_at')
    .eq('kind', kind)
    .order('created_at', { ascending: false });
  if (error) {
    fail(`Erro ao carregar ${kind}`, error.message);
    return null;
  }
  return (data ?? []).map((r: any) => ({ id: r.id, teamId: r.team_id, createdAt: r.created_at, data: r.data || {} }));
}

export async function createTeamItem<T>(kind: SimpleItemKind, teamId: string, data: T): Promise<string | null> {
  const { error } = await supabase.from('team_items').insert({ team_id: teamId, kind, data });
  if (error) {
    fail(`Erro ao criar ${kind}`, error.message);
    return 'Não foi possível salvar.';
  }
  return null;
}

export async function updateTeamItem<T>(id: string, data: T): Promise<string | null> {
  const { data: rows, error } = await supabase.from('team_items').update({ data }).eq('id', id).select('id');
  if (error || !rows || rows.length === 0) {
    fail('Erro ao editar item', error?.message || 'nenhuma linha alterada');
    return 'Não foi possível salvar.';
  }
  return null;
}

export async function deleteTeamItem(id: string): Promise<string | null> {
  const { data, error } = await supabase.from('team_items').delete().eq('id', id).select('id');
  if (error || !data || data.length === 0) {
    fail('Erro ao apagar item', error?.message || 'nenhuma linha apagada');
    return 'Não foi possível apagar.';
  }
  return null;
}

// Aceita só links http/https (evita "javascript:" e afins)
export const safeUrl = (url?: string) => {
  const u = (url || '').trim();
  return /^https?:\/\//i.test(u) ? u : '';
};
