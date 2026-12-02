-- =====================================================================
-- Swim Performance — estrutura do banco de dados (Supabase / PostgreSQL)
-- Opção B (híbrida): tabelas próprias para equipe, diário e tempos;
-- tabelas genéricas (uma linha por registro) para o restante.
--
-- Como usar: cole tudo no SQL Editor do Supabase e clique em Run.
-- Roda dentro de uma transação: se qualquer comando falhar, nada é criado.
-- Não mexe na tabela antiga data_store.
-- =====================================================================

begin;

-- ---------------------------------------------------------------------
-- 1. Função auxiliar: atualiza a coluna updated_at a cada alteração
-- ---------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------
-- 2. PROFILES — um perfil por usuário (ligado à conta do Supabase Auth)
-- ---------------------------------------------------------------------
create table public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  full_name   text not null default '',
  role        text not null default 'athlete' check (role in ('athlete', 'coach')),
  birth_date  date,
  gender      text check (gender in ('M', 'F')),
  club        text,
  category    text,
  state       text,
  country     text,
  avatar_url  text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create trigger profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- Cria o perfil automaticamente quando alguém se cadastra.
-- Nome e papel (atleta/técnico) vêm dos dados enviados no cadastro.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name, role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    case when new.raw_user_meta_data ->> 'role' = 'coach' then 'coach' else 'athlete' end
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------
-- 3. TEAMS e TEAM_MEMBERS — equipe do técnico e atletas que entraram
-- ---------------------------------------------------------------------
create table public.teams (
  id           uuid primary key default gen_random_uuid(),
  name         text not null,
  coach_id     uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  invite_code  text not null unique
               default upper(substr(md5(random()::text || clock_timestamp()::text), 1, 6)),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create trigger teams_updated_at
  before update on public.teams
  for each row execute function public.set_updated_at();

create table public.team_members (
  team_id     uuid not null references public.teams (id) on delete cascade,
  athlete_id  uuid not null references public.profiles (id) on delete cascade,
  joined_at   timestamptz not null default now(),
  primary key (team_id, athlete_id)
);

-- ---------------------------------------------------------------------
-- 4. Funções de permissão (usadas pelas regras de acesso)
--    "security definer" evita que as regras fiquem em loop entre si.
-- ---------------------------------------------------------------------

-- O usuário logado é técnico de alguma equipe em que esse atleta está?
create or replace function public.is_coach_of(athlete uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.team_members tm
    join public.teams t on t.id = tm.team_id
    where tm.athlete_id = athlete
      and t.coach_id = auth.uid()
  );
$$;

-- O usuário logado faz parte dessa equipe (como técnico ou atleta)?
create or replace function public.is_team_member(team uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.teams where id = team and coach_id = auth.uid())
      or exists (select 1 from public.team_members where team_id = team and athlete_id = auth.uid());
$$;

-- O usuário logado é o técnico dessa equipe?
create or replace function public.is_team_coach(team uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.teams where id = team and coach_id = auth.uid());
$$;

-- O perfil informado é técnico de uma equipe da qual o usuário logado é atleta?
create or replace function public.is_my_coach(coach uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.teams t
    join public.team_members tm on tm.team_id = t.id
    where t.coach_id = coach
      and tm.athlete_id = auth.uid()
  );
$$;

-- Atleta entra numa equipe usando o código de convite.
create or replace function public.join_team(code text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  found_team uuid;
begin
  if auth.uid() is null then
    raise exception 'É preciso estar logado.';
  end if;

  select id into found_team
  from public.teams
  where invite_code = upper(trim(code));

  if found_team is null then
    raise exception 'Código de equipe inválido.';
  end if;

  insert into public.team_members (team_id, athlete_id)
  values (found_team, auth.uid())
  on conflict do nothing;

  return found_team;
end;
$$;

-- ---------------------------------------------------------------------
-- 5. DAILY_LOGS — diário do atleta (um registro por dia)
-- ---------------------------------------------------------------------
create table public.daily_logs (
  id                  uuid primary key default gen_random_uuid(),
  athlete_id          uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  log_date            date not null,
  -- sono
  bedtime             time,
  wake_time           time,
  sleep_hours         numeric(4, 2) check (sleep_hours between 0 and 24),
  sleep_quality       smallint check (sleep_quality between 0 and 10),
  -- bem-estar (escalas de 0 a 10)
  mood                smallint check (mood between 0 and 10),
  stress              smallint check (stress between 0 and 10),
  fatigue             smallint check (fatigue between 0 and 10),
  soreness            smallint check (soreness between 0 and 10),
  urine_color         smallint check (urine_color between 0 and 8),
  resting_heart_rate  smallint check (resting_heart_rate between 0 and 250),
  nutrition_quality   smallint check (nutrition_quality between 0 and 10),
  supplements_taken   boolean,
  readiness_score     smallint check (readiness_score between 0 and 100),
  -- dor
  pain_location       text,
  pain_intensity      smallint check (pain_intensity between 0 and 10),
  pain_notes          text,
  -- treino (PSE = esforço, PSR = recuperação; minutos para o cálculo de carga)
  pool_rpe            smallint check (pool_rpe between 0 and 10),
  pool_psr            smallint check (pool_psr between 0 and 10),
  pool_minutes        smallint check (pool_minutes between 0 and 600),
  gym_rpe             smallint check (gym_rpe between 0 and 10),
  gym_psr             smallint check (gym_psr between 0 and 10),
  gym_minutes         smallint check (gym_minutes between 0 and 600),
  -- metragem por zona
  aerobic_m           integer check (aerobic_m >= 0),
  anaerobic_m         integer check (anaerobic_m >= 0),
  sprint_m            integer check (sprint_m >= 0),
  notes               text,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  unique (athlete_id, log_date)
);

create trigger daily_logs_updated_at
  before update on public.daily_logs
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------
-- 6. CYCLE_LOGS — ciclo menstrual (só a atleta vê, salvo se compartilhar)
--    Fica separado do diário porque as regras de acesso valem por linha.
-- ---------------------------------------------------------------------
create table public.cycle_logs (
  id                 uuid primary key default gen_random_uuid(),
  athlete_id         uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  log_date           date not null,
  active             boolean not null default false,
  start_date         date,
  end_date           date,
  disposition        smallint check (disposition between 0 and 10),
  pain               smallint check (pain between 0 and 10),
  flow               text check (flow in ('Leve', 'Moderado', 'Intenso')),
  shared_with_coach  boolean not null default false,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  unique (athlete_id, log_date)
);

create trigger cycle_logs_updated_at
  before update on public.cycle_logs
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------
-- 7. SWIM_TIMES — tempos registrados
-- ---------------------------------------------------------------------
create table public.swim_times (
  id          uuid primary key default gen_random_uuid(),
  athlete_id  uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  swim_date   date not null,
  event       text not null,
  stroke      text,
  distance    integer check (distance > 0),
  course      text,
  time_text   text not null,
  seconds     numeric(8, 2) not null check (seconds > 0),
  type        text not null check (type in ('Treino', 'Competição', 'Tiro')),
  meet_name   text,
  meet_id     text,
  rpe         smallint check (rpe between 0 and 10),
  psr         smallint check (psr between 0 and 10),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create trigger swim_times_updated_at
  before update on public.swim_times
  for each row execute function public.set_updated_at();

create index swim_times_athlete_idx on public.swim_times (athlete_id, swim_date desc);

-- ---------------------------------------------------------------------
-- 8. ATHLETE_RECORDS — demais registros do atleta (um por linha)
-- ---------------------------------------------------------------------
create table public.athlete_records (
  id           uuid primary key default gen_random_uuid(),
  athlete_id   uuid not null references public.profiles (id) on delete cascade,
  kind         text not null check (kind in (
                 'assessment',    -- avaliação física
                 'body',          -- composição corporal
                 'biomechanics',  -- análise de vídeo
                 'gym_log',       -- registro de academia
                 'meet_record',   -- resultado de competição
                 'pb_records'     -- quadro de recordes pessoais
               )),
  record_date  date,
  data         jsonb not null default '{}'::jsonb,
  created_by   uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create trigger athlete_records_updated_at
  before update on public.athlete_records
  for each row execute function public.set_updated_at();

create index athlete_records_athlete_idx on public.athlete_records (athlete_id, kind);

-- ---------------------------------------------------------------------
-- 9. TEAM_ITEMS — conteúdo do técnico para a equipe (um por linha)
-- ---------------------------------------------------------------------
create table public.team_items (
  id                 uuid primary key default gen_random_uuid(),
  team_id            uuid not null references public.teams (id) on delete cascade,
  kind               text not null check (kind in (
                       'plan',          -- treino de água / preparação
                       'gym_plan',      -- plano de academia
                       'competition',   -- competição do calendário
                       'strategy',      -- tática de prova
                       'resource',      -- biblioteca (livros, filmes)
                       'calendar',      -- evento do calendário
                       'announcement',  -- aviso do mural
                       'registration'   -- cadastros (grupos, tipos de treino)
                     )),
  target_athlete_id  uuid references public.profiles (id) on delete cascade,  -- vazio = equipe toda
  item_date          date,
  data               jsonb not null default '{}'::jsonb,
  created_by         uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);

create trigger team_items_updated_at
  before update on public.team_items
  for each row execute function public.set_updated_at();

create index team_items_team_idx on public.team_items (team_id, kind);

-- ---------------------------------------------------------------------
-- 10. Liga o RLS em todas as tabelas novas
-- ---------------------------------------------------------------------
alter table public.profiles         enable row level security;
alter table public.teams            enable row level security;
alter table public.team_members     enable row level security;
alter table public.daily_logs       enable row level security;
alter table public.cycle_logs       enable row level security;
alter table public.swim_times       enable row level security;
alter table public.athlete_records  enable row level security;
alter table public.team_items       enable row level security;

-- ---------------------------------------------------------------------
-- 11. Regras de acesso (policies) — só valem para quem está logado
-- ---------------------------------------------------------------------

-- PROFILES: vejo o meu, os atletas da minha equipe e o meu técnico
create policy "profiles: ler" on public.profiles
  for select to authenticated
  using (id = auth.uid() or public.is_coach_of(id) or public.is_my_coach(id));

create policy "profiles: editar o próprio" on public.profiles
  for update to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

-- TEAMS: técnico cria e gerencia; membros podem ver
create policy "teams: ler" on public.teams
  for select to authenticated
  using (coach_id = auth.uid() or public.is_team_member(id));

create policy "teams: técnico cria" on public.teams
  for insert to authenticated
  with check (
    coach_id = auth.uid()
    and exists (select 1 from public.profiles where id = auth.uid() and role = 'coach')
  );

create policy "teams: técnico edita" on public.teams
  for update to authenticated
  using (coach_id = auth.uid())
  with check (coach_id = auth.uid());

create policy "teams: técnico apaga" on public.teams
  for delete to authenticated
  using (coach_id = auth.uid());

-- TEAM_MEMBERS: entrada só pela função join_team; ver e sair/remover
create policy "team_members: ler" on public.team_members
  for select to authenticated
  using (athlete_id = auth.uid() or public.is_team_coach(team_id));

create policy "team_members: sair ou remover" on public.team_members
  for delete to authenticated
  using (athlete_id = auth.uid() or public.is_team_coach(team_id));

-- DAILY_LOGS: atleta faz tudo no seu; técnico só lê
create policy "daily_logs: ler" on public.daily_logs
  for select to authenticated
  using (athlete_id = auth.uid() or public.is_coach_of(athlete_id));

create policy "daily_logs: atleta grava" on public.daily_logs
  for insert to authenticated
  with check (athlete_id = auth.uid());

create policy "daily_logs: atleta edita" on public.daily_logs
  for update to authenticated
  using (athlete_id = auth.uid())
  with check (athlete_id = auth.uid());

create policy "daily_logs: atleta apaga" on public.daily_logs
  for delete to authenticated
  using (athlete_id = auth.uid());

-- CYCLE_LOGS: só a atleta; técnico lê apenas o que ela compartilhar
create policy "cycle_logs: ler" on public.cycle_logs
  for select to authenticated
  using (athlete_id = auth.uid() or (shared_with_coach and public.is_coach_of(athlete_id)));

create policy "cycle_logs: atleta grava" on public.cycle_logs
  for insert to authenticated
  with check (athlete_id = auth.uid());

create policy "cycle_logs: atleta edita" on public.cycle_logs
  for update to authenticated
  using (athlete_id = auth.uid())
  with check (athlete_id = auth.uid());

create policy "cycle_logs: atleta apaga" on public.cycle_logs
  for delete to authenticated
  using (athlete_id = auth.uid());

-- SWIM_TIMES: atleta faz tudo no seu; técnico lê e também pode lançar
create policy "swim_times: ler" on public.swim_times
  for select to authenticated
  using (athlete_id = auth.uid() or public.is_coach_of(athlete_id));

create policy "swim_times: gravar" on public.swim_times
  for insert to authenticated
  with check (athlete_id = auth.uid() or public.is_coach_of(athlete_id));

create policy "swim_times: editar" on public.swim_times
  for update to authenticated
  using (athlete_id = auth.uid() or public.is_coach_of(athlete_id))
  with check (athlete_id = auth.uid() or public.is_coach_of(athlete_id));

create policy "swim_times: apagar" on public.swim_times
  for delete to authenticated
  using (athlete_id = auth.uid() or public.is_coach_of(athlete_id));

-- ATHLETE_RECORDS: atleta e seu técnico leem e gravam
create policy "athlete_records: ler" on public.athlete_records
  for select to authenticated
  using (athlete_id = auth.uid() or public.is_coach_of(athlete_id));

create policy "athlete_records: gravar" on public.athlete_records
  for insert to authenticated
  with check (athlete_id = auth.uid() or public.is_coach_of(athlete_id));

create policy "athlete_records: editar" on public.athlete_records
  for update to authenticated
  using (athlete_id = auth.uid() or public.is_coach_of(athlete_id))
  with check (athlete_id = auth.uid() or public.is_coach_of(athlete_id));

create policy "athlete_records: apagar" on public.athlete_records
  for delete to authenticated
  using (athlete_id = auth.uid() or public.is_coach_of(athlete_id));

-- TEAM_ITEMS: membros leem (atleta só vê o da equipe toda ou o dele); técnico gerencia
create policy "team_items: ler" on public.team_items
  for select to authenticated
  using (
    public.is_team_coach(team_id)
    or (
      public.is_team_member(team_id)
      and (target_athlete_id is null or target_athlete_id = auth.uid())
    )
  );

create policy "team_items: técnico grava" on public.team_items
  for insert to authenticated
  with check (public.is_team_coach(team_id));

create policy "team_items: técnico edita" on public.team_items
  for update to authenticated
  using (public.is_team_coach(team_id))
  with check (public.is_team_coach(team_id));

create policy "team_items: técnico apaga" on public.team_items
  for delete to authenticated
  using (public.is_team_coach(team_id));

-- ---------------------------------------------------------------------
-- 12. Permissões das chaves
--     anon (visitante sem login): nada.
--     authenticated (logado): tudo, filtrado pelas regras acima.
--     Em profiles, o usuário NÃO pode mudar o próprio papel (role).
-- ---------------------------------------------------------------------
revoke all on public.profiles, public.teams, public.team_members, public.daily_logs,
              public.cycle_logs, public.swim_times, public.athlete_records, public.team_items
  from anon;

grant select, insert, update, delete
  on public.teams, public.daily_logs, public.cycle_logs, public.swim_times,
     public.athlete_records, public.team_items
  to authenticated;

grant select, delete on public.team_members to authenticated;

grant select on public.profiles to authenticated;
revoke update on public.profiles from authenticated;
grant update (full_name, birth_date, gender, club, category, state, country, avatar_url)
  on public.profiles to authenticated;

revoke execute on function public.join_team(text) from public, anon;
grant execute on function public.join_team(text) to authenticated;

revoke execute on function public.handle_new_user() from public, anon, authenticated;

commit;
