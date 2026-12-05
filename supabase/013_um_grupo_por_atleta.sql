-- =====================================================================
-- Swim Performance — cada atleta fica em UM grupo de treino por equipe
--
-- Decisão de 04/12: o atleta é Fundista OU Velocista (ou outro grupo), nunca
-- dois ao mesmo tempo. Ao colocar o atleta num grupo, o banco tira ele dos
-- outros grupos da MESMA equipe (em outra equipe ele pode ter outro grupo).
-- Rodar uma vez no SQL Editor, depois do 012. Roda numa transação.
-- =====================================================================

begin;

-- 1. Arruma o que já existe: se alguém está em mais de um grupo da mesma
--    equipe, fica só no grupo em que entrou por último.
delete from public.team_group_members gm
using public.team_groups g
where gm.group_id = g.id
  and exists (
    select 1
    from public.team_group_members gm2
    join public.team_groups g2 on g2.id = gm2.group_id
    where gm2.athlete_id = gm.athlete_id
      and g2.team_id = g.team_id
      and (gm2.added_at, gm2.group_id) > (gm.added_at, gm.group_id)
  );

-- 2. Daqui para frente: entrar num grupo tira dos outros grupos da equipe
create or replace function public.one_group_per_team()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.team_group_members gm
  using public.team_groups g, public.team_groups novo
  where gm.group_id = g.id
    and novo.id = new.group_id
    and g.team_id = novo.team_id
    and gm.athlete_id = new.athlete_id
    and gm.group_id <> new.group_id;
  return new;
end;
$$;

revoke all on function public.one_group_per_team() from public, anon, authenticated;

drop trigger if exists team_group_members_one_group on public.team_group_members;
create trigger team_group_members_one_group
  before insert on public.team_group_members
  for each row execute function public.one_group_per_team();

commit;
