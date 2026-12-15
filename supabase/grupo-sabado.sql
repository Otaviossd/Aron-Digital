-- Tanda del sábado 19/12 (19:30): las inscripciones nuevas se guardan con grupo = 3.
-- Si ya corriste supabase/grupos-clase.sql esta línea no cambia nada. Si no la corriste, corré ESE archivo primero
-- (asigna grupo 1 a los de antes del 03/12 y limpia duplicados) y recién después abrí la página del sábado.
alter table public.inscripciones_evento add column if not exists grupo smallint not null default 2;

-- Verificación: cuántos hay en cada grupo.
select grupo, count(*) from public.inscripciones_evento where evento = 'clase-gratis-2026-12-20' group by grupo order by grupo;
