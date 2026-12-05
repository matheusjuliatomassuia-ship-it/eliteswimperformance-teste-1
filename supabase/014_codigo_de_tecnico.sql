-- =====================================================================
-- Swim Performance — só cria conta de TÉCNICO quem tem o código de técnico
--
-- Decisão de 05/12: qualquer pessoa podia se cadastrar como técnico. Agora o
-- cadastro de técnico pede um código que só a coordenação tem.
--   * O código fica guardado no Vault (criptografado), nunca no site/GitHub.
--   * O site confere o código antes de criar a conta (check_coach_code) e o
--     banco confere de novo ao criar o perfil (ninguém "pula" a tela).
--   * Atletas continuam se cadastrando normalmente (entram na equipe pelo
--     código de convite do técnico).
-- Rodar uma vez no SQL Editor, depois do 013. Roda numa transação.
-- No resultado aparece o CÓDIGO gerado: anote e passe só para técnicos.
-- Para trocar o código depois: ver o fim deste arquivo.
-- =====================================================================

begin;

-- 1. Gera um código aleatório (ex.: 7F3A9-C21B0) e guarda no Vault
select vault.create_secret(
  (select upper(substr(h, 1, 5) || '-' || substr(h, 6, 5)) from (select replace(gen_random_uuid()::text, '-', '') as h) x),
  'codigo_tecnico',
  'Código pedido no cadastro de técnico do Swim Performance'
);

-- 2. Confere um código (ignora espaços, hífen e maiúsculas/minúsculas)
create or replace function public.check_coach_code(p_code text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g')) =
    upper(regexp_replace(s.decrypted_secret, '[^A-Za-z0-9]', '', 'g')),
    false)
  from vault.decrypted_secrets s
  where s.name = 'codigo_tecnico';
$$;

revoke all on function public.check_coach_code(text) from public;
grant execute on function public.check_coach_code(text) to anon, authenticated;

-- 3. Criar perfil: técnico só com o código certo
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  wants_coach boolean := new.raw_user_meta_data ->> 'role' = 'coach';
begin
  if wants_coach and not coalesce(public.check_coach_code(new.raw_user_meta_data ->> 'coach_code'), false) then
    raise exception 'CODIGO_TECNICO_INVALIDO';
  end if;

  insert into public.profiles (id, full_name, role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    case when wants_coach then 'coach' else 'athlete' end
  );
  return new;
end;
$$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;

commit;

-- Mostra o código atual (anote e guarde fora do GitHub)
select decrypted_secret as codigo_de_tecnico from vault.decrypted_secrets where name = 'codigo_tecnico';

-- ---------------------------------------------------------------------
-- TROCAR O CÓDIGO (quando quiser; os técnicos que já têm conta não são afetados):
--   select vault.update_secret(
--     (select id from vault.secrets where name = 'codigo_tecnico'),
--     (select upper(substr(h, 1, 5) || '-' || substr(h, 6, 5)) from (select replace(gen_random_uuid()::text, '-', '') as h) x)
--   );
--   select decrypted_secret from vault.decrypted_secrets where name = 'codigo_tecnico';
-- ---------------------------------------------------------------------
