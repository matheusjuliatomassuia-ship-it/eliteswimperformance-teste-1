-- Swim Performance — categoria calculada pela data de nascimento
--
-- A partir daqui a categoria do atleta é calculada no site pela data de
-- nascimento (idade no ano da temporada). A coluna profiles.category passa a
-- guardar só a CORREÇÃO feita pelo técnico (vazia = automática).
--   * O atleta não pode mais mudar a própria categoria.
--   * O técnico corrige pela função set_athlete_category (só de atleta da equipe dele).
-- Rodar uma vez no SQL Editor, depois do 008.

-- 1. Categorias escolhidas à mão antes viram "automática"
update public.profiles set category = null where category is not null;

-- 2. Só códigos válidos (ou vazio)
alter table public.profiles drop constraint if exists profiles_category_check;
alter table public.profiles add constraint profiles_category_check check (
  category is null or category in (
    'premirim', 'mirim1', 'mirim2', 'petiz1', 'petiz2', 'infantil1', 'infantil2',
    'juvenil1', 'juvenil2', 'junior1', 'junior2', 'senior'
  )
);

-- 3. Ninguém muda a categoria editando o próprio perfil
revoke update (category) on public.profiles from authenticated;

-- 4. Técnico corrige a categoria de um atleta da equipe dele (null = voltar para automática)
create or replace function public.set_athlete_category(athlete uuid, new_category text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_coach_of(athlete) then
    raise exception 'Só o técnico da equipe pode mudar a categoria deste atleta.';
  end if;
  update public.profiles
     set category = nullif(new_category, '')
   where id = athlete and role = 'athlete';
end;
$$;

revoke execute on function public.set_athlete_category(uuid, text) from public, anon;
grant execute on function public.set_athlete_category(uuid, text) to authenticated;
