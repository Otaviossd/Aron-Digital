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
