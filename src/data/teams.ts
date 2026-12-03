// Equipes, grupos de treino e convites (tabelas teams, team_members,
// team_groups, team_group_members e team_invites).
// As regras do banco (RLS) garantem que cada técnico só mexe nas próprias equipes.
import { athleteCategory } from '../utils/category';
import { supabase } from '../supabaseSync';
import { AthleteProfile } from '../../types';

export interface TeamGroup {
  id: string;
  teamId: string;
  name: string;
  athleteIds: string[];
}

export interface TeamAthlete {
  id: string;
  name: string;
  birthDate: string;
  gender: 'M' | 'F';
  category: string;
  photoUrl?: string;
}

export interface CoachTeam {
  id: string;
  name: string;
  athletes: TeamAthlete[];
  groups: TeamGroup[];
  invite: { code: string; expiresAt: string } | null; // código ativo (ainda válido)
}

export interface AthleteTeam {
  id: string;
  name: string;
  coachName: string;
  groupNames: string[];
}

const fail = (context: string, message: string) => {
  console.error(`[SwimPerformance] ${context}:`, message);
};

// ── Técnico ───────────────────────────────────────────────────────────

export async function loadCoachTeams(coachId: string): Promise<CoachTeam[]> {
  const { data: teams, error } = await supabase
    .from('teams')
    .select('id, name')
    .eq('coach_id', coachId)
    .order('created_at', { ascending: true });
  if (error) {
    fail('Erro ao carregar equipes', error.message);
    return [];
  }
  if (!teams || teams.length === 0) return [];

  const teamIds = teams.map((t) => t.id);
  const nowIso = new Date().toISOString();

  const [membersRes, groupsRes, invitesRes] = await Promise.all([
    supabase
      .from('team_members')
      .select('team_id, athlete_id, profiles(full_name, birth_date, gender, category, avatar_url)')
      .in('team_id', teamIds),
    supabase.from('team_groups').select('id, team_id, name').in('team_id', teamIds).order('name'),
    supabase
      .from('team_invites')
      .select('code, team_id, expires_at')
      .in('team_id', teamIds)
      .gt('expires_at', nowIso),
  ]);

  if (membersRes.error) fail('Erro ao carregar atletas', membersRes.error.message);
  if (groupsRes.error) fail('Erro ao carregar grupos', groupsRes.error.message);
  if (invitesRes.error) fail('Erro ao carregar convites', invitesRes.error.message);

  const groups = groupsRes.data ?? [];
  const groupIds = groups.map((g) => g.id);
  let groupMembers: { group_id: string; athlete_id: string }[] = [];
  if (groupIds.length > 0) {
    const { data, error: gmError } = await supabase
      .from('team_group_members')
      .select('group_id, athlete_id')
      .in('group_id', groupIds);
    if (gmError) fail('Erro ao carregar membros dos grupos', gmError.message);
    groupMembers = data ?? [];
  }

  return teams.map((t) => {
    const athletes: TeamAthlete[] = (membersRes.data ?? [])
      .filter((m: any) => m.team_id === t.id)
      .map((m: any) => ({
        id: m.athlete_id,
        name: m.profiles?.full_name || 'Atleta',
        birthDate: m.profiles?.birth_date || '',
        gender: m.profiles?.gender || 'M',
        category: m.profiles?.category || '',
        photoUrl: m.profiles?.avatar_url || undefined,
      }))
      .sort((a: TeamAthlete, b: TeamAthlete) => a.name.localeCompare(b.name, 'pt-BR'));

    const invite = (invitesRes.data ?? []).find((i) => i.team_id === t.id);

    return {
      id: t.id,
      name: t.name,
      athletes,
      groups: groups
        .filter((g) => g.team_id === t.id)
        .map((g) => ({
          id: g.id,
          teamId: g.team_id,
          name: g.name,
          athleteIds: groupMembers.filter((gm) => gm.group_id === g.id).map((gm) => gm.athlete_id),
        })),
      invite: invite ? { code: invite.code, expiresAt: invite.expires_at } : null,
    };
  });
}

// Lista única de atletas de todas as equipes do técnico (usada pelas outras telas)
export function athletesFromTeams(teams: CoachTeam[]): AthleteProfile[] {
  const byId = new Map<string, AthleteProfile>();
  teams.forEach((t) =>
    t.athletes.forEach((a) => {
      if (!byId.has(a.id)) {
        byId.set(a.id, {
          id: a.id,
          name: a.name,
          groupId: athleteCategory(a.birthDate, a.category)?.id || 'Geral', // código da categoria (ex.: juvenil2)
          birthDate: a.birthDate,
          gender: a.gender,
          photoUrl: a.photoUrl,
          active: true,
        });
      }
    }),
  );
  return Array.from(byId.values());
}

export async function createTeam(name: string): Promise<string | null> {
  const { error } = await supabase.from('teams').insert({ name: name.trim() });
  if (error) {
    fail('Erro ao criar equipe', error.message);
    return 'Não foi possível criar a equipe.';
  }
  return null;
}

// Exclui uma equipe criada por engano. Só deixa se ela estiver vazia
// (sem atletas, treinos, competições, avisos ou indicações), porque apagar a
// equipe apaga junto tudo o que é dela.
export async function deleteTeam(teamId: string): Promise<string | null> {
  const count = async (table: string) => {
    // conta pela coluna team_id (team_members não tem coluna id)
    const { count: n, error } = await supabase.from(table).select('team_id', { count: 'exact', head: true }).eq('team_id', teamId);
    if (error) fail(`Erro ao conferir ${table}`, error.message);
    return error ? -1 : n ?? 0;
  };
  const [members, plans, items] = await Promise.all([count('team_members'), count('training_plans'), count('team_items')]);
  if (members < 0 || plans < 0 || items < 0) return 'Não foi possível conferir a equipe. Tente de novo.';
  if (members > 0) return 'Só dá para excluir uma equipe sem atletas. Remova os atletas antes.';
  if (plans > 0 || items > 0) {
    return 'Esta equipe já tem treinos, competições, avisos ou indicações. Para não perder esses dados, ela não pode ser excluída.';
  }
  const { data, error } = await supabase.from('teams').delete().eq('id', teamId).select('id');
  if (error || !data || data.length === 0) {
    fail('Erro ao excluir equipe', error?.message || 'nenhuma linha apagada');
    return 'Não foi possível excluir a equipe.';
  }
  return null;
}

export async function generateInvite(teamId: string): Promise<{ code: string; expiresAt: string } | string> {
  const { data, error } = await supabase.rpc('create_team_invite', { team: teamId });
  if (error || !data || data.length === 0) {
    fail('Erro ao gerar código', error?.message || 'sem retorno');
    return 'Não foi possível gerar o código.';
  }
  return { code: data[0].invite_code, expiresAt: data[0].valid_until };
}

// Técnico corrige a categoria de um atleta (vazio = volta a ser calculada pela data)
export async function setAthleteCategory(athleteId: string, category: string): Promise<string | null> {
  const { error } = await supabase.rpc('set_athlete_category', { athlete: athleteId, new_category: category || null });
  if (error) {
    fail('Erro ao mudar categoria', error.message);
    return 'Não foi possível mudar a categoria.';
  }
  return null;
}

export async function removeAthleteFromTeam(teamId: string, athleteId: string): Promise<string | null> {
  const { error } = await supabase
    .from('team_members')
    .delete()
    .eq('team_id', teamId)
    .eq('athlete_id', athleteId);
  if (error) {
    fail('Erro ao remover atleta', error.message);
    return 'Não foi possível remover o atleta.';
  }
  return null;
}

export async function createGroup(teamId: string, name: string): Promise<string | null> {
  const { error } = await supabase.from('team_groups').insert({ team_id: teamId, name: name.trim() });
  if (error) {
    fail('Erro ao criar grupo', error.message);
    if (error.code === '23505') return 'Já existe um grupo com esse nome nesta equipe.';
    return 'Não foi possível criar o grupo.';
  }
  return null;
}

export async function deleteGroup(groupId: string): Promise<string | null> {
  const { error } = await supabase.from('team_groups').delete().eq('id', groupId);
  if (error) {
    fail('Erro ao apagar grupo', error.message);
    return 'Não foi possível apagar o grupo.';
  }
  return null;
}

export async function setAthleteInGroup(groupId: string, athleteId: string, inGroup: boolean): Promise<string | null> {
  const { error } = inGroup
    ? await supabase.from('team_group_members').insert({ group_id: groupId, athlete_id: athleteId })
    : await supabase.from('team_group_members').delete().eq('group_id', groupId).eq('athlete_id', athleteId);
  if (error) {
    fail('Erro ao atualizar grupo', error.message);
    return 'Não foi possível atualizar o grupo.';
  }
  return null;
}

// ── Atleta ────────────────────────────────────────────────────────────

// Devolve null se a leitura falhar (para a tela não confundir erro com "sem equipe")
export async function loadAthleteTeams(athleteId: string): Promise<AthleteTeam[] | null> {
  const [membersRes, groupsRes] = await Promise.all([
    supabase
      .from('team_members')
      // A equipe se liga a "profiles" por dois caminhos (técnico e atletas);
      // o "!teams_coach_id_fkey" diz ao Supabase que queremos o técnico.
      .select('team_id, teams(name, coach:profiles!teams_coach_id_fkey(full_name))')
      .eq('athlete_id', athleteId),
    supabase
      .from('team_group_members')
      .select('team_groups(name, team_id)')
      .eq('athlete_id', athleteId),
  ]);
  if (membersRes.error) {
    fail('Erro ao carregar equipes do atleta', membersRes.error.message);
    return null;
  }
  const groups = (groupsRes.data ?? []).map((g: any) => g.team_groups).filter(Boolean);
  return (membersRes.data ?? []).map((m: any) => ({
    id: m.team_id,
    name: m.teams?.name || 'Equipe',
    coachName: m.teams?.coach?.full_name || '',
    groupNames: groups.filter((g: any) => g.team_id === m.team_id).map((g: any) => g.name),
  }));
}

export async function joinTeam(code: string): Promise<string | null> {
  const { error } = await supabase.rpc('join_team', { p_code: code });
  if (error) {
    fail('Erro ao entrar na equipe', error.message);
    if (error.message.includes('inválido ou expirado')) {
      return 'Código inválido ou expirado. Peça um código novo ao seu técnico.';
    }
    return 'Não foi possível entrar na equipe.';
  }
  return null;
}

export async function leaveTeam(teamId: string, athleteId: string): Promise<string | null> {
  return removeAthleteFromTeam(teamId, athleteId);
}
