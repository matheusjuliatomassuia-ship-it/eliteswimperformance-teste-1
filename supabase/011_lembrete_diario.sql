-- =====================================================================
-- Swim Performance — lembrete do diário por notificação (Web Push)
--
--   * O atleta ativa no Perfil; o site guarda a "inscrição" do aparelho
--     (endereço de entrega do navegador + 2 chaves públicas) nesta tabela.
--   * Cada um vê e apaga só as próprias inscrições. Gravar é pela função
--     save_push_subscription (num celular dividido, a inscrição passa para
--     quem ativou por último).
--   * A função lembrete-diario (Edge Function) pergunta ao banco quem deve
--     receber: atletas com inscrição que ainda não enviaram o bem-estar de hoje.
--     Só ela pode perguntar, e precisa da senha interna guardada no Vault.
--   * Apagar a conta apaga as inscrições junto (em cascata).
-- Rodar uma vez no SQL Editor, depois do 010. Roda numa transação.
-- =====================================================================

begin;

-- 1. Inscrições dos aparelhos
create table public.push_subscriptions (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles(id) on delete cascade,
  endpoint   text not null unique,
  p256dh     text not null,
  auth       text not null,
  created_at timestamptz not null default now()
);

create index push_subscriptions_user_idx on public.push_subscriptions (user_id);

alter table public.push_subscriptions enable row level security;

create policy "push_subscriptions: ver as minhas" on public.push_subscriptions
  for select to authenticated
  using (user_id = auth.uid());

create policy "push_subscriptions: apagar as minhas" on public.push_subscriptions
  for delete to authenticated
  using (user_id = auth.uid());

revoke all on public.push_subscriptions from anon;
revoke insert, update on public.push_subscriptions from authenticated;

-- 2. Ativar o lembrete neste aparelho (cria ou passa a inscrição para quem está logado)
create or replace function public.save_push_subscription(p_endpoint text, p_p256dh text, p_auth text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
begin
  if me is null then
    raise exception 'NAO_LOGADO';
  end if;
  if p_endpoint is null or p_endpoint !~ '^https://' or length(p_endpoint) > 1000
     or coalesce(p_p256dh, '') = '' or coalesce(p_auth, '') = ''
     or length(p_p256dh) > 200 or length(p_auth) > 100 then
    raise exception 'INSCRICAO_INVALIDA';
  end if;

  insert into public.push_subscriptions (user_id, endpoint, p256dh, auth)
  values (me, p_endpoint, p_p256dh, p_auth)
  on conflict (endpoint) do update
    set user_id = excluded.user_id,
        p256dh = excluded.p256dh,
        auth = excluded.auth,
        created_at = now();
end;
$$;

revoke all on function public.save_push_subscription(text, text, text) from public, anon;
grant execute on function public.save_push_subscription(text, text, text) to authenticated;

-- 3. Senha interna do agendamento (gerada aqui, guardada criptografada no Vault)
select vault.create_secret(
  replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', ''),
  'lembrete_diario_segredo',
  'Senha interna usada pelo agendamento do lembrete do diário'
);

-- 4. Quem deve receber o lembrete agora (só a Edge Function, com a senha certa)
create or replace function public.diary_reminder_targets(p_segredo text)
returns table (endpoint text, p256dh text, auth text)
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_segredo is null or p_segredo is distinct from (
       select s.decrypted_secret from vault.decrypted_secrets s
       where s.name = 'lembrete_diario_segredo'
     ) then
    raise exception 'SEGREDO_INVALIDO';
  end if;

  return query
    select ps.endpoint, ps.p256dh, ps.auth
    from public.push_subscriptions ps
    join public.profiles p on p.id = ps.user_id
    where p.role = 'athlete'
      and not exists (
        select 1 from public.daily_logs d
        where d.athlete_id = ps.user_id
          and d.log_date = (now() at time zone 'America/Sao_Paulo')::date
          and d.wellbeing_submitted_at is not null
      );
end;
$$;

revoke all on function public.diary_reminder_targets(text) from public, anon, authenticated;
grant execute on function public.diary_reminder_targets(text) to service_role;

commit;
