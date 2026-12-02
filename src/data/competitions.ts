// Competições da equipe (tabela team_items, tipo 'competition', uma linha por competição).
// A equipe toda vê o calendário e os resultados; só o técnico cria, edita e apaga
// (as regras do banco garantem isso).
// Cada resultado também vira um tempo na tabela swim_times do atleta (aba Tempos),
// ligado à competição pelo meet_id. Apagar a competição ou o resultado apaga esse tempo.
import { supabase } from '../supabaseSync';
import { Course } from '../../types';

export type CompetitionType = 'Pool' | 'OpenWater';
export type CompetitionPriority = 'A' | 'B' | 'C';

export interface CompetitionResult {
  id: string;
  athleteId: string;
  athleteName: string;     // guardado junto: o atleta não consegue ler o perfil dos colegas
  event: string;
  time: string;            // 00:56.45
  swimTimeId: string | null; // tempo correspondente na aba Tempos
}

export interface TeamCompetition {
  id: string;
  teamId: string;
  name: string;
  startDate: string;       // AAAA-MM-DD
  endDate: string;
  location: string;
  type: CompetitionType;
  poolSize: '25m' | '50m';
  priority: CompetitionPriority;
  categoryIds: string[];   // categorias (ex.: juvenil2); vazio = todas
  results: CompetitionResult[];
}

export type CompetitionInput = Omit<TeamCompetition, 'id' | 'results'>;

export const POOL_EVENTS = [
  '50m Livre', '100m Livre', '200m Livre', '400m Livre', '800m Livre', '1500m Livre',
  '50m Peito', '100m Peito', '200m Peito',
  '50m Costas', '100m Costas', '200m Costas',
  '50m Borboleta', '100m Borboleta', '200m Borboleta',
  '100m Medley', '200m Medley', '400m Medley',
];
export const OPEN_WATER_EVENTS = ['500m', '1k', '1.5k', '2k', '2.5k', '3k', '5k', '10k'];

// Provas possíveis na competição (100m Medley só existe em piscina de 25 m)
export const eventsFor = (c: Pick<TeamCompetition, 'type' | 'poolSize'>) =>
  c.type === 'OpenWater' ? OPEN_WATER_EVENTS : c.poolSize === '25m' ? POOL_EVENTS : POOL_EVENTS.filter((e) => e !== '100m Medley');

// Piscina de 50 m e águas abertas contam como piscina longa na aba Tempos
export const courseFor = (c: Pick<TeamCompetition, 'type' | 'poolSize'>) =>
  c.type === 'OpenWater' || c.poolSize === '50m' ? Course.LCM : Course.SCM;

const fail = (context: string, message: string) => console.error(`[SwimPerformance] ${context}:`, message);

function rowToCompetition(r: any): TeamCompetition {
  const d = r.data || {};
  return {
    id: r.id,
    teamId: r.team_id,
    name: d.name || '',
    startDate: d.startDate || r.item_date || '',
    endDate: d.endDate || d.startDate || r.item_date || '',
    location: d.location || '',
    type: d.type === 'OpenWater' ? 'OpenWater' : 'Pool',
    poolSize: d.poolSize === '25m' ? '25m' : '50m',
    priority: ['A', 'B', 'C'].includes(d.priority) ? d.priority : 'B',
    categoryIds: Array.isArray(d.categoryIds) ? d.categoryIds : [],
    results: Array.isArray(d.results) ? d.results : [],
  };
}

const toData = (c: CompetitionInput, results: CompetitionResult[]) => ({
  name: c.name.trim(),
  startDate: c.startDate,
  endDate: c.endDate,
  location: c.location.trim(),
  type: c.type,
  poolSize: c.poolSize,
  priority: c.priority,
  categoryIds: c.categoryIds,
  results,
});

export async function loadCompetitions(): Promise<TeamCompetition[] | null> {
  const { data, error } = await supabase
    .from('team_items')
    .select('id, team_id, item_date, data')
    .eq('kind', 'competition')
    .order('item_date', { ascending: true });
  if (error) {
    fail('Erro ao carregar competições', error.message);
    return null;
  }
  return (data ?? []).map(rowToCompetition);
}

export async function createCompetition(c: CompetitionInput): Promise<string | null> {
  const { error } = await supabase.from('team_items').insert({
    team_id: c.teamId,
    kind: 'competition',
    item_date: c.startDate,
    data: toData(c, []),
  });
  if (error) {
    fail('Erro ao criar competição', error.message);
    return 'Não foi possível salvar a competição.';
  }
  return null;
}

// Edita os dados da competição e acerta os tempos ligados (nome, data e piscina)
export async function updateCompetition(existing: TeamCompetition, c: CompetitionInput): Promise<string | null> {
  const { error } = await supabase
    .from('team_items')
    .update({ item_date: c.startDate, data: toData(c, existing.results) })
    .eq('id', existing.id);
  if (error) {
    fail('Erro ao editar competição', error.message);
    return 'Não foi possível salvar a competição.';
  }
  const ids = existing.results.map((r) => r.swimTimeId).filter(Boolean) as string[];
  if (ids.length > 0) {
    const { error: timesError } = await supabase
      .from('swim_times')
      .update({ meet_name: c.name.trim(), swim_date: c.startDate, course: courseFor(c) })
      .in('id', ids);
    if (timesError) {
      fail('Erro ao acertar os tempos da competição', timesError.message);
      return 'A competição foi salva, mas os tempos ligados a ela não foram atualizados.';
    }
  }
  return null;
}

// Grava a lista de resultados (depois de incluir ou tirar resultados)
export async function saveResults(c: TeamCompetition, results: CompetitionResult[]): Promise<string | null> {
  const { error } = await supabase
    .from('team_items')
    .update({ data: toData(c, results) })
    .eq('id', c.id);
  if (error) {
    fail('Erro ao salvar resultados', error.message);
    return 'Não foi possível salvar os resultados.';
  }
  return null;
}

export async function deleteCompetition(id: string): Promise<string | null> {
  const { data, error } = await supabase.from('team_items').delete().eq('id', id).select('id');
  if (error || !data || data.length === 0) {
    fail('Erro ao apagar competição', error?.message || 'nenhuma linha apagada');
    return 'Não foi possível apagar a competição.';
  }
  return null;
}
