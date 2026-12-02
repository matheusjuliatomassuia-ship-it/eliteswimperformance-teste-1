-- =====================================================================
-- Swim Performance — equipes: convites com validade e grupos de treino
--
--  * Convite: o técnico gera um código de 8 caracteres que vale 24 horas.
--    Gerar um código novo cancela o anterior da mesma equipe.
--  * Um técnico pode ter várias equipes (ex.: Juvenil e Júnior).
--  * Grupos de treino: dentro de uma equipe, o técnico separa atletas por
--    tipo de treino. Ex.: na equipe Juvenil, "Velocistas" e "Fundistas /
--    Águas abertas", cada grupo com seu treino de água e sua academia.
--    O técnico dá o nome que quiser. Um atleta pode estar em mais de um grupo.
--  * Conteúdo do técnico (team_items) pode ir para a equipe toda
--    (ex.: preparação física e preventivo), para um grupo (ex.: treino de
--    água e academia dos velocistas) ou para um atleta.
--
-- Rodar no SQL Editor depois do 002. Roda numa transação.
-- =====================================================================

begin;

-- ---------------------------------------------------------------------
-- 1. Convites com validade (substituem o código fixo da equipe)
-- ---------------------------------------------------------------------
alter table public.teams drop column invite_code;

-- Gera 8 caracteres aleatórios sem os que se confundem (O/0, I/1)
create or replace function public.random_invite_code()
returns text
language plpgsql
volatile
set search_path = ''
as $$
declare
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';  -- 32 símbolos
  bytes bytea := decode(replace(gen_random_uuid()::text, '-', ''), 'hex');
  positions constant int[] := array[0, 1, 2, 3, 4, 5, 7, 9];      -- bytes totalmente aleatórios do UUID
  result text := '';
  p int;
begin
  foreach p in array positions loop
    result := result || substr(alphabet, 1 + (get_byte(bytes, p) % 32), 1);
  end loop;
  return result;
end;
$$;

create table public.team_invites (
  code        text primary key,
  team_id     uuid not null references public.teams (id) on delete cascade,
  created_by  uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at  timestamptz not null default now(),
  expires_at  timestamptz not null
);

create index team_invites_team_idx on public.team_invites (team_id);

-- Técnico gera um código novo (vale 24 h) e cancela o anterior
create or replace function public.create_team_invite(team uuid)
returns table (invite_code text, valid_until timestamptz)
language plpgsql
security definer
set search_path = ''
as $$
declare
  new_code text;
  until    timestamptz := now() + interval '24 hours';
begin
  if not public.is_team_coach(team) then
    raise exception 'Só o técnico da equipe pode gerar o código.';
  end if;

  update public.team_invites t
     set expires_at = now()
   where t.team_id = team
     and t.expires_at > now();

  loop
    new_code := public.random_invite_code();
    exit when not exists (select 1 from public.team_invites t where t.code = new_code);
  end loop;

  insert into public.team_invites (code, team_id, created_by, expires_at)
  values (new_code, team, auth.uid(), until);

  return query select new_code, until;
end;
$$;

-- Atleta entra com o código (aceita com ou sem hífen, maiúsculas ou minúsculas)
drop function public.join_team(text);

create or replace function public.join_team(p_code text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  normalized text := upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'));
  found_team uuid;
begin
  if auth.uid() is null then
    raise exception 'É preciso estar logado.';
  end if;

  select i.team_id into found_team
    from public.team_invites i
   where i.code = normalized
     and i.expires_at > now();

  if found_team is null then
    raise exception 'Código inválido ou expirado. Peça um código novo ao seu técnico.';
  end if;

  insert into public.team_members (team_id, athlete_id)
  values (found_team, auth.uid())
  on conflict do nothing;

  return found_team;
end;
$$;

alter table public.team_invites enable row level security;

create policy "team_invites: técnico vê" on public.team_invites
  for select to authenticated
  using (public.is_team_coach(team_id));

-- ---------------------------------------------------------------------
-- 2. Grupos de treino dentro da equipe (ex.: Velocistas, Fundistas)
-- ---------------------------------------------------------------------
create table public.team_groups (
  id          uuid primary key default gen_random_uuid(),
  team_id     uuid not null references public.teams (id) on delete cascade,
  name        text not null,
  created_at  timestamptz not null default now(),
  unique (team_id, name)
);

create table public.team_group_members (
  group_id    uuid not null references public.team_groups (id) on delete cascade,
  athlete_id  uuid not null references public.profiles (id) on delete cascade,
  added_at    timestamptz not null default now(),
  primary key (group_id, athlete_id)
);

-- O usuário logado é técnico da equipe desse grupo?
create or replace function public.is_group_coach(grp uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.team_groups g
    join public.teams t on t.id = g.team_id
    where g.id = grp
      and t.coach_id = auth.uid()
  );
$$;

-- O usuário logado está nesse grupo?
create or replace function public.is_in_group(grp uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.team_group_members
    where group_id = grp and athlete_id = auth.uid()
  );
$$;

-- O atleta faz parte da equipe desse grupo? (só atletas da equipe entram no grupo)
create or replace function public.athlete_in_group_team(grp uuid, athlete uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.team_groups g
    join public.team_members tm on tm.team_id = g.team_id
    where g.id = grp
      and tm.athlete_id = athlete
  );
$$;

-- Quem sai da equipe sai também dos grupos dela
create or replace function public.remove_from_team_groups()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.team_group_members gm
   using public.team_groups g
   where gm.group_id = g.id
     and g.team_id = old.team_id
     and gm.athlete_id = old.athlete_id;
  return old;
end;
$$;

create trigger team_members_cleanup_groups
  after delete on public.team_members
  for each row execute function public.remove_from_team_groups();

alter table public.team_groups        enable row level security;
alter table public.team_group_members enable row level security;

create policy "team_groups: ler" on public.team_groups
  for select to authenticated
  using (public.is_team_member(team_id));

create policy "team_groups: técnico cria" on public.team_groups
  for insert to authenticated
  with check (public.is_team_coach(team_id));

create policy "team_groups: técnico edita" on public.team_groups
  for update to authenticated
  using (public.is_team_coach(team_id))
  with check (public.is_team_coach(team_id));

create policy "team_groups: técnico apaga" on public.team_groups
  for delete to authenticated
  using (public.is_team_coach(team_id));

create policy "team_group_members: ler" on public.team_group_members
  for select to authenticated
  using (athlete_id = auth.uid() or public.is_group_coach(group_id));

create policy "team_group_members: técnico adiciona" on public.team_group_members
  for insert to authenticated
  with check (public.is_group_coach(group_id) and public.athlete_in_group_team(group_id, athlete_id));

create policy "team_group_members: técnico remove" on public.team_group_members
  for delete to authenticated
  using (public.is_group_coach(group_id));

-- ---------------------------------------------------------------------
-- 3. Conteúdo do técnico: equipe toda, um grupo ou um atleta
-- ---------------------------------------------------------------------
alter table public.team_items
  add column target_group_id uuid references public.team_groups (id) on delete cascade;

-- O grupo precisa ser da mesma equipe do item
create or replace function public.group_belongs_to_team(grp uuid, team uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.team_groups where id = grp and team_id = team);
$$;

drop policy "team_items: ler"           on public.team_items;
drop policy "team_items: técnico grava" on public.team_items;
drop policy "team_items: técnico edita" on public.team_items;

create policy "team_items: ler" on public.team_items
  for select to authenticated
  using (
    public.is_team_coach(team_id)
    or (
      public.is_team_member(team_id)
      and (
        (target_athlete_id is null and target_group_id is null)              -- equipe toda
        or target_athlete_id = auth.uid()                                     -- só para mim
        or (target_group_id is not null and public.is_in_group(target_group_id))  -- meu grupo
      )
    )
  );

create policy "team_items: técnico grava" on public.team_items
  for insert to authenticated
  with check (
    public.is_team_coach(team_id)
    and (target_group_id is null or public.group_belongs_to_team(target_group_id, team_id))
  );

create policy "team_items: técnico edita" on public.team_items
  for update to authenticated
  using (public.is_team_coach(team_id))
  with check (
    public.is_team_coach(team_id)
    and (target_group_id is null or public.group_belongs_to_team(target_group_id, team_id))
  );

-- ---------------------------------------------------------------------
-- 4. Permissões
-- ---------------------------------------------------------------------
revoke all on public.team_invites, public.team_groups, public.team_group_members from anon;

grant select on public.team_invites to authenticated;
grant select, insert, update, delete on public.team_groups to authenticated;
grant select, insert, delete on public.team_group_members to authenticated;

revoke execute on function public.create_team_invite(uuid) from public, anon;
grant  execute on function public.create_team_invite(uuid) to authenticated;
revoke execute on function public.join_team(text) from public, anon;
grant  execute on function public.join_team(text) to authenticated;
revoke execute on function public.random_invite_code() from public, anon, authenticated;
revoke execute on function public.remove_from_team_groups() from public, anon, authenticated;

commit;
