-- Inscripciones de la clase gratuita presencial (LNO Academy). Separado de "leads" porque no es
-- parte del funil del curso digital: es gente que se anota para ir a la clase presencial y entrar
-- al grupo de WhatsApp del evento. Rodar una vez en el SQL Editor de Supabase.

create table if not exists public.inscripciones_evento (
  id uuid primary key default gen_random_uuid(),
  -- qué evento, por si en el futuro hay más de una clase gratis (ver EVENTO.slug en lib/config.ts)
  evento text not null default 'clase-gratis-2026-12-20',
  name text not null check (char_length(name) <= 120),
  email text not null check (email = lower(email) and char_length(email) <= 254),
  -- siempre con código de país real (+595...), igual que en "leads" (ver lib/telefono.ts)
  phone text not null,
  created_at timestamptz not null default now(),
  -- true apenas la persona hace click en "Entrar al grupo" (no confirma que entró, solo que clickeó)
  whatsapp_click_at timestamptz,
  unique (evento, email)
);

alter table public.inscripciones_evento enable row level security;

drop policy if exists "inscripciones_evento_admin_select" on public.inscripciones_evento;
create policy "inscripciones_evento_admin_select" on public.inscripciones_evento
  for select to authenticated
  using (public.is_admin());

-- Resumen para el panel de admin: cuántos se anotaron y cuántos clickearon para entrar al grupo.
create or replace function public.admin_evento(p_evento text default 'clase-gratis-2026-12-20')
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'inscritos', (select count(*) from public.inscripciones_evento where evento = p_evento and not public.es_prueba(email)),
    'entraron_whatsapp', (select count(*) from public.inscripciones_evento where evento = p_evento and whatsapp_click_at is not null and not public.es_prueba(email)),
    'ultimos', (
      select coalesce(jsonb_agg(t order by t.created_at desc), '[]'::jsonb) from (
        select name, email, phone, created_at, whatsapp_click_at
        from public.inscripciones_evento
        where evento = p_evento and not public.es_prueba(email)
        order by created_at desc limit 20
      ) t
    )
  )
  where public.is_admin()
$$;
