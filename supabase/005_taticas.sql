-- =====================================================================
-- Swim Performance — táticas de prova (estratégias) e comentários
--
--  * Estratégia: tempo-alvo, parciais com instrução e pontos de foco para
--    uma prova, de um atleta. Pode ser ligada a uma competição da equipe.
--  * Quem cria:
--      - o técnico, para um atleta da sua equipe: o técnico e o atleta veem;
--      - o próprio atleta, para simular: fica só dele até ele ligar
--        "Compartilhar com o técnico" (e pode desligar depois).
--  * Cada um só edita e apaga a estratégia que criou.
--  * Comentários: quem vê a estratégia pode comentar (para técnico e atleta
--    discutirem). Cada um apaga só os próprios comentários.
--
-- Rodar no SQL Editor depois do 004. Roda numa transação.
-- =====================================================================

begin;

-- ---------------------------------------------------------------------
-- 1. Tabelas
-- ---------------------------------------------------------------------
create table public.strategies (
  id              uuid primary key default gen_random_uuid(),
  athlete_id      uuid not null references public.profiles (id) on delete cascade,
  created_by      uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  competition_id  uuid references public.team_items (id) on delete set null,   -- vazio = sem competição
  event           text not null check (char_length(event) between 1 and 60),
  target_time     text check (target_time ~ '^\d{2}:\d{2}\.\d{2}$'),           -- 00:56.45
  splits          jsonb not null default '[]'::jsonb,   -- [{ distance, time, instruction }]
  focus_points    jsonb not null default '[]'::jsonb,   -- ["Saída forte", ...]
  notes           text check (char_length(notes) <= 2000),
  shared          boolean not null default false,       -- estratégia do atleta visível ao técnico?
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create trigger strategies_updated_at
  before update on public.strategies
  for each row execute function public.set_updated_at();

create index strategies_athlete_idx on public.strategies (athlete_id);

create table public.strategy_comments (
  id           uuid primary key default gen_random_uuid(),
  strategy_id  uuid not null references public.strategies (id) on delete cascade,
  author_id    uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  body         text not null check (char_length(btrim(body)) between 1 and 1000),
  created_at   timestamptz not null default now()
);

create index strategy_comments_strategy_idx on public.strategy_comments (strategy_id, created_at);

-- ---------------------------------------------------------------------
-- 2. Funções de apoio (security definer: leem as tabelas sem cair no RLS)
-- ---------------------------------------------------------------------

-- O usuário logado pode ver essa estratégia?
-- Atleta: as dele (todas). Técnico: as que criou para atletas da equipe e
-- as que o atleta compartilhou.
create or replace function public.can_read_strategy(strat uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.strategies s
    where s.id = strat
      and (
        s.athlete_id = auth.uid()
        or (public.is_coach_of(s.athlete_id) and (s.created_by <> s.athlete_id or s.shared))
      )
  );
$$;

-- A competição é de uma equipe em que o atleta está?
create or replace function public.competition_for_athlete(comp uuid, athlete uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.team_items ti
    join public.team_members tm on tm.team_id = ti.team_id
    where ti.id = comp and ti.kind = 'competition' and tm.athlete_id = athlete
  );
$$;

-- ---------------------------------------------------------------------
-- 3. Regras de acesso
-- ---------------------------------------------------------------------
alter table public.strategies        enable row level security;
alter table public.strategy_comments enable row level security;

create policy "strategies: ler" on public.strategies
  for select to authenticated
  using (
    athlete_id = auth.uid()
    or (public.is_coach_of(athlete_id) and (created_by <> athlete_id or shared))
  );

create policy "strategies: criar" on public.strategies
  for insert to authenticated
  with check (
    created_by = auth.uid()
    and (athlete_id = auth.uid() or public.is_coach_of(athlete_id))
    and (competition_id is null or public.competition_for_athlete(competition_id, athlete_id))
  );

create policy "strategies: autor edita" on public.strategies
  for update to authenticated
  using (created_by = auth.uid())
  with check (
    created_by = auth.uid()
    and (athlete_id = auth.uid() or public.is_coach_of(athlete_id))
    and (competition_id is null or public.competition_for_athlete(competition_id, athlete_id))
  );

create policy "strategies: autor apaga" on public.strategies
  for delete to authenticated
  using (created_by = auth.uid());

create policy "strategy_comments: ler" on public.strategy_comments
  for select to authenticated
  using (public.can_read_strategy(strategy_id));

create policy "strategy_comments: comentar" on public.strategy_comments
  for insert to authenticated
  with check (author_id = auth.uid() and public.can_read_strategy(strategy_id));

create policy "strategy_comments: autor apaga" on public.strategy_comments
  for delete to authenticated
  using (author_id = auth.uid());

-- ---------------------------------------------------------------------
-- 4. Permissões
--    Autor e atleta da estratégia não mudam depois de criada; comentário
--    não é editado (só apagado).
-- ---------------------------------------------------------------------
revoke all on public.strategies, public.strategy_comments from anon;
revoke all on public.strategies, public.strategy_comments from authenticated;

grant select, delete on public.strategies to authenticated;
grant insert (id, athlete_id, competition_id, event, target_time, splits, focus_points, notes, shared)
  on public.strategies to authenticated;
grant update (competition_id, event, target_time, splits, focus_points, notes, shared)
  on public.strategies to authenticated;

grant select, delete on public.strategy_comments to authenticated;
grant insert (id, strategy_id, body) on public.strategy_comments to authenticated;

revoke execute on function public.can_read_strategy(uuid) from public, anon;
grant  execute on function public.can_read_strategy(uuid) to authenticated;
revoke execute on function public.competition_for_athlete(uuid, uuid) from public, anon;
grant  execute on function public.competition_for_athlete(uuid, uuid) to authenticated;

commit;
