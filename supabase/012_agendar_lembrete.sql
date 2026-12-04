-- =====================================================================
-- Swim Performance — agenda o lembrete do diário: 7h e 12h (Brasília)
--
-- Rodar DEPOIS de: 011 rodado + função lembrete-diario publicada com os
-- segredos VAPID_PUBLIC_KEY e VAPID_PRIVATE_KEY.
-- O agendador do Supabase usa o horário UTC: Brasília = UTC − 3 (sem horário
-- de verão desde 2019), então 7h = 10h UTC e 12h = 15h UTC.
-- Para mudar o horário: rodar de novo com outros números (o nome igual substitui).
-- Para parar: select cron.unschedule('lembrete-diario-manha');
--             select cron.unschedule('lembrete-diario-tarde');
-- =====================================================================

create extension if not exists pg_cron;
create extension if not exists pg_net;

select cron.schedule(
  'lembrete-diario-manha',
  '0 10 * * *',
  $$
  select net.http_post(
    url := 'https://ycjyodvxbzpholsggujb.supabase.co/functions/v1/lembrete-diario',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-lembrete-segredo', (select decrypted_secret from vault.decrypted_secrets where name = 'lembrete_diario_segredo')
    ),
    body := '{"turno": "manha"}'::jsonb,
    timeout_milliseconds := 30000
  );
  $$
);

select cron.schedule(
  'lembrete-diario-tarde',
  '0 15 * * *',
  $$
  select net.http_post(
    url := 'https://ycjyodvxbzpholsggujb.supabase.co/functions/v1/lembrete-diario',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-lembrete-segredo', (select decrypted_secret from vault.decrypted_secrets where name = 'lembrete_diario_segredo')
    ),
    body := '{"turno": "tarde"}'::jsonb,
    timeout_milliseconds := 30000
  );
  $$
);

-- Conferir: deve listar os dois agendamentos
select jobname, schedule, active from cron.job where jobname like 'lembrete-diario-%';
