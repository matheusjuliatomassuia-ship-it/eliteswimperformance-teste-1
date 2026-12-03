-- Swim Performance — remove as tabelas do site antigo
--
-- data_store, atletas, tecnicos e tecnico_atleta eram do site antigo
-- (antes do Supabase Auth). Só tinham dados de teste e nenhuma tela usa
-- mais essas tabelas. Antes de rodar, foi feito backup em CSV.
--
-- Sem "cascade": se algo ainda depender de alguma delas, o Supabase avisa
-- com erro em vez de apagar junto sem perguntar.
-- "if exists": num banco novo (sem essas tabelas) o script não dá erro.

drop table if exists public.tecnico_atleta;
drop table if exists public.atletas;
drop table if exists public.tecnicos;
drop table if exists public.data_store;
