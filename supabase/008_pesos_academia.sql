-- Swim Performance — pesos da academia na resposta do treino
--
-- Nova coluna gym_loads em session_feedback: lista com os exercícios em que
-- o peso (ou as repetições) mudou desde a última vez. Ex.:
--   [{"name": "Supino reto", "kg": 40}, {"name": "Agachamento", "kg": 60, "reps": "8"}]
-- Quando o atleta repete o peso, nada é gravado: o site mostra o peso anterior.
-- Rodar uma vez no SQL Editor, depois do 004.

alter table public.session_feedback
  add column if not exists gym_loads jsonb;

-- Formato: lista de até 40 itens; só em treino feito
alter table public.session_feedback
  drop constraint if exists session_feedback_gym_loads_check;
alter table public.session_feedback
  add constraint session_feedback_gym_loads_check check (
    gym_loads is null
    or (completed and jsonb_typeof(gym_loads) = 'array' and jsonb_array_length(gym_loads) between 1 and 40)
  );

-- O atleta só grava colunas liberadas uma a uma (ver 004); libera a nova
grant insert (gym_loads) on public.session_feedback to authenticated;
