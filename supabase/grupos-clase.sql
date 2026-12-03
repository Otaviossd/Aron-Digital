-- Clase gratis: dos grupos de WhatsApp + limpieza de inscripciones duplicadas.
-- Correr UNA vez en el SQL Editor de Supabase (se puede volver a correr sin problema).

-- 1) Columna del grupo: los nuevos inscritos nacen en el grupo 2.
alter table public.inscripciones_evento add column if not exists grupo smallint not null default 2;

-- 2) Duplicados: misma persona inscrita dos o más veces (mismo WhatsApp, o mismo email).
--    Se queda una sola fila (la que ya entró al grupo, y si no, la más antigua) y conserva la fecha de entrada al grupo.
create temp table _dup on commit drop as
select id, evento, rn, mc from (
  select id, evento,
         row_number() over (partition by evento, right(regexp_replace(phone, '\D', '', 'g'), 9) order by (whatsapp_click_at is null), created_at) as rn,
         min(whatsapp_click_at) over (partition by evento, right(regexp_replace(phone, '\D', '', 'g'), 9)) as mc,
         length(regexp_replace(phone, '\D', '', 'g')) as len
  from public.inscripciones_evento
) t where len >= 9;

update public.inscripciones_evento i set whatsapp_click_at = d.mc
from _dup d where d.id = i.id and d.rn = 1 and i.whatsapp_click_at is null and d.mc is not null;
delete from public.inscripciones_evento i using _dup d where d.id = i.id and d.rn > 1;

-- Mismo email (con mayúsculas o espacios distintos)
create temp table _dup2 on commit drop as
select id, rn, mc from (
  select id,
         row_number() over (partition by evento, lower(trim(email)) order by (whatsapp_click_at is null), created_at) as rn,
         min(whatsapp_click_at) over (partition by evento, lower(trim(email))) as mc
  from public.inscripciones_evento
) t;
update public.inscripciones_evento i set whatsapp_click_at = d.mc
from _dup2 d where d.id = i.id and d.rn = 1 and i.whatsapp_click_at is null and d.mc is not null;
delete from public.inscripciones_evento i using _dup2 d where d.id = i.id and d.rn > 1;

-- 3) Grupos: todo lo inscrito hasta las 17:05 del 03/12 (hora de Paraguay) fue al grupo 1 (el lleno),
--    salvo los 3 que ya entraron al grupo 2. Los que se inscriban después quedan en el grupo 2.
update public.inscripciones_evento set grupo = 1 where created_at < '2026-12-03 17:05:00-03';

update public.inscripciones_evento
set grupo = 2, whatsapp_click_at = coalesce(whatsapp_click_at, now())
where evento = 'clase-gratis-2026-12-20'
  and (
    right(regexp_replace(phone, '\D', '', 'g'), 9) = '992173774'
    or name ilike '%christian achar%'
    or name ilike '%sebastian gonzalez%' or name ilike '%sebastián gonzalez%'
  );

-- 4) Conferencia
select grupo, count(*) as inscritos, count(whatsapp_click_at) as entraron, count(*) - count(whatsapp_click_at) as faltan_entrar
from public.inscripciones_evento where evento = 'clase-gratis-2026-12-20' group by grupo order by grupo;
select name, phone, created_at from public.inscripciones_evento where evento = 'clase-gratis-2026-12-20' and grupo = 2 and whatsapp_click_at is not null order by created_at;
