-- Swim Performance — privacidade: "Apagar minha conta"
--
-- O usuário apaga a própria conta pelo site (aba Perfil). O banco apaga em
-- cascata o perfil e tudo ligado a ele: diário, respostas de treino, tempos,
-- recordes, testes, vídeos (registros), táticas e comentários.
--   * Técnico que tem equipe NÃO pode apagar a conta por aqui: as equipes, com os
--     treinos e o mural de todos os atletas, seriam apagadas junto. Ele precisa
--     excluir as equipes antes.
--   * Os ARQUIVOS de vídeo ficam no Storage e o banco não os apaga: o site apaga
--     a pasta do atleta antes de chamar a função (por isso a regra nova do item 3).
--   * O aceite da política de privacidade fica nos dados da conta (Supabase Auth);
--     não precisa de coluna nova.
-- Rodar uma vez no SQL Editor, depois do 009. Roda numa transação.

begin;

-- 1. O técnico tem equipe? (o site pergunta antes de apagar qualquer coisa)
create or replace function public.my_account_has_teams()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.teams t where t.coach_id = auth.uid());
$$;

revoke all on function public.my_account_has_teams() from public, anon;
grant execute on function public.my_account_has_teams() to authenticated;

-- 2. Apaga a conta de quem está logado (e só dela)
create or replace function public.delete_my_account()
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
  if exists (select 1 from public.teams t where t.coach_id = me) then
    raise exception 'TEM_EQUIPES';
  end if;
  -- profiles e todas as tabelas ligadas a ele são apagadas em cascata
  delete from auth.users where id = me;
end;
$$;

revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

-- 3. O atleta pode apagar os arquivos de vídeo da própria pasta (<id do atleta>/...)
drop policy if exists "videos: atleta apaga os seus" on storage.objects;
create policy "videos: atleta apaga os seus" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'videos'
    and public.video_athlete(name) = auth.uid()
  );

commit;
