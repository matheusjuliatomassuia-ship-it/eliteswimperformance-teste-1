-- =====================================================================
-- Swim Performance — vídeos do Vídeo Lab (Supabase Storage)
--
--  * Balde (bucket) "videos", PRIVADO: nada é público; o site pede um link
--    temporário (1 hora) para tocar cada vídeo.
--  * Cada vídeo fica numa pasta com o id do atleta: <id do atleta>/<arquivo>
--  * Quem vê: o próprio atleta e o técnico da equipe dele.
--  * Quem envia e apaga: só o técnico da equipe do atleta.
--  * Limite: 50 MB por arquivo (limite do plano grátis), só vídeo.
--
-- Rodar no SQL Editor depois do 005. Roda numa transação.
-- =====================================================================

begin;

-- 1. Balde privado com limite de tamanho e tipo
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('videos', 'videos', false, 52428800, array['video/mp4', 'video/quicktime', 'video/webm', 'video/x-m4v', 'video/3gpp'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- 2. Função de apoio: o id do atleta é a primeira pasta do caminho.
--    Devolve null se a pasta não for um id válido (em vez de dar erro).
create or replace function public.video_athlete(object_name text)
returns uuid
language plpgsql
immutable
set search_path = ''
as $$
declare
  folder text := split_part(object_name, '/', 1);
begin
  if folder ~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' then
    return folder::uuid;
  end if;
  return null;
end;
$$;

-- 3. Regras de acesso aos arquivos do balde "videos"
drop policy if exists "videos: ler" on storage.objects;
drop policy if exists "videos: tecnico envia" on storage.objects;
drop policy if exists "videos: tecnico apaga" on storage.objects;

create policy "videos: ler" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'videos'
    and (
      public.video_athlete(name) = auth.uid()
      or public.is_coach_of(public.video_athlete(name))
    )
  );

create policy "videos: tecnico envia" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'videos'
    and public.video_athlete(name) is not null
    and public.is_coach_of(public.video_athlete(name))
  );

create policy "videos: tecnico apaga" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'videos'
    and public.is_coach_of(public.video_athlete(name))
  );

commit;
