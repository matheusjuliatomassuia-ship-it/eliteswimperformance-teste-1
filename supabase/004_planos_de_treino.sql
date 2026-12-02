-- =====================================================================
-- Swim Performance — planos de treino e respostas dos atletas
--
--  * Plano de treino: o técnico monta uma atividade (Natação, Musculação,
--    Preparação Física ou Preventivo) para a equipe toda, um grupo ou um atleta.
--      - De um dia só (ex.: treino de água do dia, preparação física do dia,
--        água extra de um atleta): início = fim = a data do treino.
--      - Que se repete (ex.: academia ter/qui por 2 meses): dias da semana
--        + período (início e fim).
--  * Ajuste individual: num plano que se repete, o técnico pode definir
--    outros dias da semana só para um atleta (ou nenhum dia = não faz).
--  * Resposta do atleta: uma por plano, por dia. Fez ou não fez (com motivo),
--    PSE, PSR, duração real e comentário. Enviada uma vez, sem alteração,
--    no dia do treino ou no dia seguinte.
--
-- Dias da semana: 0 = domingo, 1 = segunda ... 6 = sábado.
-- Rodar no SQL Editor depois do 003. Roda numa transação.
-- =====================================================================

begin;

-- ---------------------------------------------------------------------
-- 1. Planos de treino
-- ---------------------------------------------------------------------
create table public.training_plans (
  id                 uuid primary key default gen_random_uuid(),
  team_id            uuid not null references public.teams (id) on delete cascade,
  target_group_id    uuid references public.team_groups (id) on delete cascade,  -- vazio = equipe toda
  target_athlete_id  uuid references public.profiles (id) on delete cascade,     -- vazio = equipe/grupo
  kind               text not null check (kind in ('Natação', 'Musculação', 'Preparação Física', 'Preventivo')),
  category           text check (category in ('Ordinário', 'Choque', 'Recuperativo', 'Manutenção')),
  title              text not null default '',
  start_date         date not null,
  end_date           date,                         -- vazio = sem data final
  weekdays           smallint[] not null,          -- dias da semana em que acontece
  start_time         time,
  planned_minutes    smallint check (planned_minutes between 1 and 600),
  planned_volume_m   integer check (planned_volume_m >= 0),
  content            jsonb not null default '{}'::jsonb,  -- séries da água ou exercícios
  video_url          text,
  created_by         uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  check (end_date is null or end_date >= start_date),
  check (target_group_id is null or target_athlete_id is null),
  check (cardinality(weekdays) between 1 and 7),
  check (weekdays <@ array[0, 1, 2, 3, 4, 5, 6]::smallint[])
);

create trigger training_plans_updated_at
  before update on public.training_plans
  for each row execute function public.set_updated_at();

create index training_plans_team_idx on public.training_plans (team_id, start_date);

-- ---------------------------------------------------------------------
-- 2. Ajuste individual de dias da semana
-- ---------------------------------------------------------------------
create table public.plan_athlete_days (
  plan_id     uuid not null references public.training_plans (id) on delete cascade,
  athlete_id  uuid not null references public.profiles (id) on delete cascade,
  weekdays    smallint[] not null default '{}',   -- vazio = este atleta não faz esta atividade
  primary key (plan_id, athlete_id),
  check (weekdays <@ array[0, 1, 2, 3, 4, 5, 6]::smallint[])
);

-- ---------------------------------------------------------------------
-- 3. Respostas dos atletas
-- ---------------------------------------------------------------------
create table public.session_feedback (
  id              uuid primary key default gen_random_uuid(),
  plan_id         uuid not null references public.training_plans (id) on delete cascade,
  athlete_id      uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  session_date    date not null,
  completed       boolean not null,
  skip_reason     text check (skip_reason in ('Lesão', 'Doença', 'Falta', 'Outro')),
  skip_note       text,
  rpe             smallint check (rpe between 0 and 10),
  psr             smallint check (psr between 0 and 10),
  actual_minutes  smallint check (actual_minutes between 1 and 600),
  notes           text,
  submitted_at    timestamptz not null default now(),
  unique (plan_id, athlete_id, session_date),
  -- fez: precisa de PSE e duração; não fez: precisa de motivo
  check (
    (completed and skip_reason is null and rpe is not null and actual_minutes is not null)
    or (not completed and skip_reason is not null)
  )
);

create index session_feedback_athlete_idx on public.session_feedback (athlete_id, session_date);

-- ---------------------------------------------------------------------
-- 4. Funções de permissão
-- ---------------------------------------------------------------------

-- Data de hoje no horário de Brasília
create or replace function public.today_brt()
returns date
language sql
stable
set search_path = ''
as $$
  select (now() at time zone 'America/Sao_Paulo')::date;
$$;

-- O usuário logado é técnico da equipe desse plano?
create or replace function public.is_plan_coach(plan uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.training_plans p
    join public.teams t on t.id = p.team_id
    where p.id = plan
      and t.coach_id = auth.uid()
  );
$$;

-- O atleta faz parte da equipe?
create or replace function public.athlete_in_team(team uuid, athlete uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.team_members where team_id = team and athlete_id = athlete);
$$;

-- O plano é para esse atleta? (equipe toda, grupo dele ou ele mesmo)
create or replace function public.plan_targets_athlete(plan uuid, athlete uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.training_plans p
    where p.id = plan
      and public.athlete_in_team(p.team_id, athlete)
      and (
        (p.target_group_id is null and p.target_athlete_id is null)
        or p.target_athlete_id = athlete
        or exists (
          select 1 from public.team_group_members gm
          where gm.group_id = p.target_group_id and gm.athlete_id = athlete
        )
      )
  );
$$;

-- O plano acontece nesse dia para esse atleta? (período + dias da semana + ajuste individual)
create or replace function public.plan_occurs_for(plan uuid, athlete uuid, d date)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.plan_targets_athlete(plan, athlete)
     and exists (
       select 1
       from public.training_plans p
       left join public.plan_athlete_days ad
              on ad.plan_id = p.id and ad.athlete_id = athlete
       where p.id = plan
         and d >= p.start_date
         and (p.end_date is null or d <= p.end_date)
         and extract(dow from d)::smallint = any (coalesce(ad.weekdays, p.weekdays))
     );
$$;

-- O plano já tem alguma resposta? (se tiver, não pode ser apagado, só encerrado)
create or replace function public.plan_has_feedback(plan uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.session_feedback where plan_id = plan);
$$;

-- ---------------------------------------------------------------------
-- 5. Regras de acesso
-- ---------------------------------------------------------------------
alter table public.training_plans    enable row level security;
alter table public.plan_athlete_days enable row level security;
alter table public.session_feedback  enable row level security;

-- PLANOS: o técnico vê os da equipe; o atleta vê os da equipe toda, dos grupos dele e os dele
create policy "training_plans: ler" on public.training_plans
  for select to authenticated
  using (
    public.is_team_coach(team_id)
    or (
      public.is_team_member(team_id)
      and (
        (target_group_id is null and target_athlete_id is null)
        or target_athlete_id = auth.uid()
        or (target_group_id is not null and public.is_in_group(target_group_id))
      )
    )
  );

create policy "training_plans: técnico cria" on public.training_plans
  for insert to authenticated
  with check (
    public.is_team_coach(team_id)
    and (target_group_id is null or public.group_belongs_to_team(target_group_id, team_id))
    and (target_athlete_id is null or public.athlete_in_team(team_id, target_athlete_id))
  );

create policy "training_plans: técnico edita" on public.training_plans
  for update to authenticated
  using (public.is_team_coach(team_id))
  with check (
    public.is_team_coach(team_id)
    and (target_group_id is null or public.group_belongs_to_team(target_group_id, team_id))
    and (target_athlete_id is null or public.athlete_in_team(team_id, target_athlete_id))
  );

create policy "training_plans: técnico apaga se ninguém respondeu" on public.training_plans
  for delete to authenticated
  using (public.is_team_coach(team_id) and not public.plan_has_feedback(id));

-- AJUSTE INDIVIDUAL: o técnico gerencia; o atleta vê o próprio
create policy "plan_athlete_days: ler" on public.plan_athlete_days
  for select to authenticated
  using (athlete_id = auth.uid() or public.is_plan_coach(plan_id));

create policy "plan_athlete_days: técnico cria" on public.plan_athlete_days
  for insert to authenticated
  with check (public.is_plan_coach(plan_id) and public.plan_targets_athlete(plan_id, athlete_id));

create policy "plan_athlete_days: técnico edita" on public.plan_athlete_days
  for update to authenticated
  using (public.is_plan_coach(plan_id))
  with check (public.is_plan_coach(plan_id) and public.plan_targets_athlete(plan_id, athlete_id));

create policy "plan_athlete_days: técnico apaga" on public.plan_athlete_days
  for delete to authenticated
  using (public.is_plan_coach(plan_id));

-- RESPOSTAS: o atleta envia uma vez (hoje ou ontem, só treino que é dele); o técnico lê
create policy "session_feedback: ler" on public.session_feedback
  for select to authenticated
  using (athlete_id = auth.uid() or public.is_plan_coach(plan_id));

create policy "session_feedback: atleta responde" on public.session_feedback
  for insert to authenticated
  with check (
    athlete_id = auth.uid()
    and session_date between public.today_brt() - 1 and public.today_brt()
    and public.plan_occurs_for(plan_id, auth.uid(), session_date)
  );

-- ---------------------------------------------------------------------
-- 6. Permissões
-- ---------------------------------------------------------------------
revoke all on public.training_plans, public.plan_athlete_days, public.session_feedback from anon;

grant select, insert, update, delete on public.training_plans    to authenticated;
grant select, insert, update, delete on public.plan_athlete_days to authenticated;

-- Resposta: só ler e enviar (sem alterar nem apagar); a hora do envio é sempre a do servidor
revoke all on public.session_feedback from authenticated;
grant select on public.session_feedback to authenticated;
grant insert (plan_id, athlete_id, session_date, completed, skip_reason, skip_note, rpe, psr, actual_minutes, notes)
  on public.session_feedback to authenticated;

commit;
