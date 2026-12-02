-- =====================================================================
-- Swim Performance — Diário: cada parte é enviada uma única vez por dia
--
-- Regras:
--   * O diário tem duas partes: bem-estar (manhã) e treino (pós-treino).
--   * Cada parte pode ser enviada uma vez por dia; depois não muda mais.
--   * O atleta só registra o diário de HOJE (horário de Brasília).
--   * O atleta não pode apagar o diário (senão apagaria e enviaria de novo).
--
-- Rodar no SQL Editor depois do schema.sql. Roda numa transação.
-- =====================================================================

begin;

-- 1. Quando cada parte foi enviada (vazio = ainda não enviada)
alter table public.daily_logs
  add column wellbeing_submitted_at timestamptz,
  add column training_submitted_at  timestamptz;

-- 2. Trava: impede alterar uma parte que já foi enviada
create or replace function public.lock_daily_log_parts()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' then
    -- Bem-estar já enviado: nenhum campo de bem-estar pode mudar
    if old.wellbeing_submitted_at is not null and (
         new.bedtime, new.wake_time, new.sleep_hours, new.sleep_quality,
         new.mood, new.stress, new.fatigue, new.soreness, new.urine_color,
         new.resting_heart_rate, new.nutrition_quality, new.supplements_taken,
         new.pain_location, new.pain_intensity, new.pain_notes
       ) is distinct from (
         old.bedtime, old.wake_time, old.sleep_hours, old.sleep_quality,
         old.mood, old.stress, old.fatigue, old.soreness, old.urine_color,
         old.resting_heart_rate, old.nutrition_quality, old.supplements_taken,
         old.pain_location, old.pain_intensity, old.pain_notes
       ) then
      raise exception 'O bem-estar de hoje já foi enviado e não pode ser alterado.';
    end if;

    -- Treino já enviado: nenhum campo de treino pode mudar
    if old.training_submitted_at is not null and (
         new.pool_rpe, new.pool_psr, new.pool_minutes,
         new.gym_rpe, new.gym_psr, new.gym_minutes,
         new.aerobic_m, new.anaerobic_m, new.sprint_m, new.notes
       ) is distinct from (
         old.pool_rpe, old.pool_psr, old.pool_minutes,
         old.gym_rpe, old.gym_psr, old.gym_minutes,
         old.aerobic_m, old.anaerobic_m, old.sprint_m, old.notes
       ) then
      raise exception 'O treino de hoje já foi enviado e não pode ser alterado.';
    end if;

    -- A data/hora de envio, uma vez marcada, não muda
    if old.wellbeing_submitted_at is not null then
      new.wellbeing_submitted_at := old.wellbeing_submitted_at;
    elsif new.wellbeing_submitted_at is not null then
      new.wellbeing_submitted_at := now();
    end if;

    if old.training_submitted_at is not null then
      new.training_submitted_at := old.training_submitted_at;
    elsif new.training_submitted_at is not null then
      new.training_submitted_at := now();
    end if;

  else -- INSERT: a hora de envio é sempre a do servidor
    if new.wellbeing_submitted_at is not null then
      new.wellbeing_submitted_at := now();
    end if;
    if new.training_submitted_at is not null then
      new.training_submitted_at := now();
    end if;
  end if;

  return new;
end;
$$;

create trigger daily_logs_lock_parts
  before insert or update on public.daily_logs
  for each row execute function public.lock_daily_log_parts();

-- 3. Regras de acesso: só o diário de hoje, e sem apagar
drop policy "daily_logs: atleta grava"  on public.daily_logs;
drop policy "daily_logs: atleta edita"  on public.daily_logs;
drop policy "daily_logs: atleta apaga"  on public.daily_logs;

create policy "daily_logs: atleta grava hoje" on public.daily_logs
  for insert to authenticated
  with check (
    athlete_id = auth.uid()
    and log_date = (now() at time zone 'America/Sao_Paulo')::date
  );

create policy "daily_logs: atleta completa hoje" on public.daily_logs
  for update to authenticated
  using (
    athlete_id = auth.uid()
    and log_date = (now() at time zone 'America/Sao_Paulo')::date
  )
  with check (
    athlete_id = auth.uid()
    and log_date = (now() at time zone 'America/Sao_Paulo')::date
  );

revoke delete on public.daily_logs from authenticated;

commit;
