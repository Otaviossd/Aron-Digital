-- Dos grupos de WhatsApp para la clase gratis: el grupo 1 se llenó, los nuevos entran al grupo 2.
-- Correr una vez en el SQL Editor de Supabase (se puede correr de nuevo sin problema).
alter table public.inscripciones_evento add column if not exists grupo smallint not null default 2;

-- Inscritos desde las 14:50 (hora de Paraguay) del 03/12/2026 = grupo 2.
-- Antes de esa hora: quien ya entró al grupo (clic o "Ya entró") = grupo 1; quien todavía no entró = grupo 2 (el grupo 1 está lleno).
update public.inscripciones_evento
set grupo = case
  when created_at >= '2026-12-03 14:50:00-03' then 2
  when whatsapp_click_at is not null then 1
  else 2
end;

-- Los 3 que ya entraron al grupo 2 (vistos en el grupo 03/12 17:04): grupo 2 y marcados como "entró".
update public.inscripciones_evento
set grupo = 2, whatsapp_click_at = coalesce(whatsapp_click_at, now())
where evento = 'clase-gratis-2026-12-20'
  and (
    right(regexp_replace(phone, '\D', '', 'g'), 9) = '992173774'
    or name ilike '%christian achar%'
    or name ilike '%sebastian gonzalez%' or name ilike '%sebastián gonzalez%'
  );

-- Verificación: cuántos hay en cada grupo y quiénes son los del grupo 2 que ya entraron.
select grupo, count(*) as inscritos, count(whatsapp_click_at) as entraron from public.inscripciones_evento where evento = 'clase-gratis-2026-12-20' group by grupo order by grupo;
select name, phone, created_at from public.inscripciones_evento where evento = 'clase-gratis-2026-12-20' and grupo = 2 and whatsapp_click_at is not null order by created_at;
