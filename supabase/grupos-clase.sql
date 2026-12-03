-- Dos grupos de WhatsApp para la clase gratis: el grupo 1 se llenó, los nuevos entran al grupo 2.
-- Correr una vez en el SQL Editor de Supabase.
alter table public.inscripciones_evento add column if not exists grupo smallint not null default 2;

-- Quienes ya entraron al grupo (clic o "Ya entró") quedan en el grupo 1; el resto (todavía sin entrar) pasa al grupo 2.
update public.inscripciones_evento set grupo = case when whatsapp_click_at is not null then 1 else 2 end;
