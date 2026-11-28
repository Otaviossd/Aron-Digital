-- ============================================================================================
-- PANEL DE LA ACADEMIA (/panel) — archivo único.
-- Todo lo que necesita el panel: clase gratis (inscripciones + embudo de la página de captura),
-- academia presencial (alumnos, grupos, cobros, financiero) y roles admin / secretaría.
--
-- Se puede correr cuantas veces haga falta (todo es "if not exists" / "create or replace"), y
-- reemplaza a los archivos viejos inscripciones-evento.sql, academia-presencial.sql,
-- academia-turmas.sql y academia-financeiro.sql. Requiere supabase/schema.sql (is_admin,
-- admins, es_prueba, page_events).
-- ============================================================================================

-- Fecha de hoy en Paraguay (el servidor de Supabase está en UTC).
create or replace function public.hoy_py()
returns date
language sql
stable
as $$ select (now() at time zone 'America/Asuncion')::date $$;

-- ============================================================
-- Roles: admin (todo, incluido /admin del curso digital) y secretaria (solo /panel)
-- ============================================================
alter table public.admins add column if not exists role text not null default 'admin' check (role in ('admin', 'secretaria'));

create or replace function public.is_admin_full()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.admins a
    where lower(a.email) = lower(coalesce(auth.jwt() ->> 'email', '')) and a.role = 'admin'
  )
$$;

-- ============================================================
-- Clase gratis: inscripciones
-- ============================================================
create table if not exists public.inscripciones_evento (
  id uuid primary key default gen_random_uuid(),
  evento text not null default 'clase-gratis-2026-12-20',
  name text not null check (char_length(name) <= 120),
  email text not null check (email = lower(email) and char_length(email) <= 254),
  phone text not null,
  created_at timestamptz not null default now(),
  whatsapp_click_at timestamptz,
  unique (evento, email)
);
alter table public.inscripciones_evento enable row level security;
drop policy if exists "inscripciones_evento_admin_select" on public.inscripciones_evento;
create policy "inscripciones_evento_admin_select" on public.inscripciones_evento
  for select to authenticated using (public.is_admin());

-- ============================================================
-- Academia presencial: grupos (turmas), alumnos y cobros
-- ============================================================
create table if not exists public.academia_turmas (
  id uuid primary key default gen_random_uuid(),
  nome text not null check (char_length(nome) <= 120),
  data_inicio date,
  -- horario / días de clase, texto libre (ej. "Lun y Mié 19 a 22 hs")
  horario text,
  activo boolean not null default true,
  notes text,
  created_at timestamptz not null default now()
);
alter table public.academia_turmas add column if not exists horario text;
alter table public.academia_turmas enable row level security;
drop policy if exists "academia_turmas_admin_all" on public.academia_turmas;
create policy "academia_turmas_admin_all" on public.academia_turmas
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

create table if not exists public.academia_alumnos (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) <= 120),
  phone text,
  email text,
  plan_valor numeric not null check (plan_valor >= 0),
  dia_vencimento int not null default 10 check (dia_vencimento between 1 and 28),
  activo boolean not null default true,
  notes text,
  turma_id uuid references public.academia_turmas(id) on delete set null,
  -- de dónde vino: clase gratis, instagram, indicación, curso online, otro
  origen text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.academia_alumnos add column if not exists turma_id uuid references public.academia_turmas(id) on delete set null;
alter table public.academia_alumnos add column if not exists origen text;
create index if not exists academia_alumnos_activo_idx on public.academia_alumnos (activo);
create index if not exists academia_alumnos_turma_idx on public.academia_alumnos (turma_id);
alter table public.academia_alumnos enable row level security;
drop policy if exists "academia_alumnos_admin_all" on public.academia_alumnos;
create policy "academia_alumnos_admin_all" on public.academia_alumnos
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

create table if not exists public.academia_cobros (
  id uuid primary key default gen_random_uuid(),
  alumno_id uuid not null references public.academia_alumnos(id) on delete cascade,
  periodo text not null check (periodo ~ '^\d{4}-\d{2}$'),
  valor numeric not null,
  vence_at date not null,
  pagado_at timestamptz,
  pago_metodo text,
  recordatorio_enviado_at timestamptz,
  created_at timestamptz not null default now(),
  unique (alumno_id, periodo)
);
create index if not exists academia_cobros_periodo_idx on public.academia_cobros (periodo);
create index if not exists academia_cobros_pendientes_idx on public.academia_cobros (vence_at) where pagado_at is null;
alter table public.academia_cobros enable row level security;
drop policy if exists "academia_cobros_admin_all" on public.academia_cobros;
create policy "academia_cobros_admin_all" on public.academia_cobros
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- ============================================================
-- Funciones de la academia
-- ============================================================

-- Genera (si faltan) los cobros del mes para cada alumno activo. Segura de repetir.
create or replace function public.admin_academia_generar_cobros(p_periodo text default to_char(now() at time zone 'America/Asuncion', 'YYYY-MM'))
returns int
language plpgsql
security definer
set search_path = public
as $$
declare
  v_creados int;
begin
  -- admin/secretaria logueados, o el cron (app/api/cron/academia-cobros, con la service role key)
  if not (public.is_admin() or coalesce(auth.jwt() ->> 'role', '') = 'service_role') then
    raise exception 'no autorizado';
  end if;
  insert into public.academia_cobros (alumno_id, periodo, valor, vence_at)
  select a.id, p_periodo, a.plan_valor,
    make_date(split_part(p_periodo, '-', 1)::int, split_part(p_periodo, '-', 2)::int, a.dia_vencimento)
  from public.academia_alumnos a
  where a.activo
  on conflict (alumno_id, periodo) do nothing;
  get diagnostics v_creados = row_count;
  return v_creados;
end;
$$;

create or replace function public.admin_academia_marcar_pago(p_cobro_id uuid, p_metodo text default null)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'no autorizado';
  end if;
  update public.academia_cobros
  set pagado_at = now(), pago_metodo = coalesce(p_metodo, pago_metodo)
  where id = p_cobro_id;
end;
$$;

-- Resumen del mes (lo usan la Visión general y el cron de recordatorios).
drop function if exists public.admin_academia_resumen(text);
create or replace function public.admin_academia_resumen(p_periodo text default to_char(now() at time zone 'America/Asuncion', 'YYYY-MM'), p_turma_id uuid default null)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'activos', (select count(*) from public.academia_alumnos where activo and (p_turma_id is null or turma_id = p_turma_id)),
    'inactivos', (select count(*) from public.academia_alumnos where not activo and (p_turma_id is null or turma_id = p_turma_id)),
    'facturacion_esperada', (select coalesce(sum(plan_valor), 0) from public.academia_alumnos where activo and (p_turma_id is null or turma_id = p_turma_id)),
    'cobrado_periodo', (
      select coalesce(sum(c.valor), 0) from public.academia_cobros c join public.academia_alumnos a on a.id = c.alumno_id
      where c.periodo = p_periodo and c.pagado_at is not null and (p_turma_id is null or a.turma_id = p_turma_id)
    ),
    'pendiente_periodo', (
      select coalesce(sum(c.valor), 0) from public.academia_cobros c join public.academia_alumnos a on a.id = c.alumno_id
      where c.periodo = p_periodo and c.pagado_at is null and (p_turma_id is null or a.turma_id = p_turma_id)
    ),
    'atrasados', (
      select count(*) from public.academia_cobros c join public.academia_alumnos a on a.id = c.alumno_id
      where c.periodo = p_periodo and c.pagado_at is null and c.vence_at < public.hoy_py() and (p_turma_id is null or a.turma_id = p_turma_id)
    ),
    'atrasados_total', (
      select count(*) from public.academia_cobros c join public.academia_alumnos a on a.id = c.alumno_id
      where c.pagado_at is null and c.vence_at < public.hoy_py() and (p_turma_id is null or a.turma_id = p_turma_id)
    ),
    'deuda_total', (
      select coalesce(sum(c.valor), 0) from public.academia_cobros c join public.academia_alumnos a on a.id = c.alumno_id
      where c.pagado_at is null and c.vence_at < public.hoy_py() and (p_turma_id is null or a.turma_id = p_turma_id)
    ),
    'cobros_generados', (
      select count(*) from public.academia_cobros c join public.academia_alumnos a on a.id = c.alumno_id
      where c.periodo = p_periodo and (p_turma_id is null or a.turma_id = p_turma_id)
    ),
    'nuevos_30d', (select count(*) from public.academia_alumnos where created_at > now() - interval '30 days' and (p_turma_id is null or turma_id = p_turma_id)),
    'de_clase_gratis', (select count(*) from public.academia_alumnos where origen = 'Clase gratis' and (p_turma_id is null or turma_id = p_turma_id))
  )
  where public.is_admin()
$$;

-- Grupos con cantidad de alumnos y la plata del mes de cada uno.
drop function if exists public.admin_academia_turmas();
create or replace function public.admin_academia_turmas(p_periodo text default to_char(now() at time zone 'America/Asuncion', 'YYYY-MM'))
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(jsonb_agg(t order by t.activo desc, t.data_inicio desc nulls last, t.nome), '[]'::jsonb) from (
    select
      tu.id, tu.nome, tu.data_inicio, tu.horario, tu.activo, tu.notes,
      (select count(*) from public.academia_alumnos a where a.turma_id = tu.id)::int as alumnos_total,
      (select count(*) from public.academia_alumnos a where a.turma_id = tu.id and a.activo)::int as alumnos_activos,
      (select coalesce(sum(a.plan_valor), 0) from public.academia_alumnos a where a.turma_id = tu.id and a.activo) as facturacion_esperada,
      (select coalesce(sum(c.valor), 0) from public.academia_cobros c join public.academia_alumnos a on a.id = c.alumno_id
        where a.turma_id = tu.id and c.periodo = p_periodo and c.pagado_at is not null) as cobrado_periodo,
      (select count(*) from public.academia_cobros c join public.academia_alumnos a on a.id = c.alumno_id
        where a.turma_id = tu.id and c.pagado_at is null and c.vence_at < public.hoy_py())::int as atrasados
    from public.academia_turmas tu
    where public.is_admin()
  ) t
$$;

-- Financiero: totales, tendencia de los últimos 12 meses, por grupo y por método de pago.
create or replace function public.admin_academia_financeiro(p_turma_id uuid default null)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'totales', (
      select jsonb_build_object(
        'facturado_total', coalesce(sum(c.valor), 0),
        'cobrado_total', coalesce(sum(c.valor) filter (where c.pagado_at is not null), 0),
        'pendiente_total', coalesce(sum(c.valor) filter (where c.pagado_at is null), 0),
        'atrasado_total', coalesce(sum(c.valor) filter (where c.pagado_at is null and c.vence_at < public.hoy_py()), 0)
      )
      from public.academia_cobros c join public.academia_alumnos a on a.id = c.alumno_id
      where public.is_admin() and (p_turma_id is null or a.turma_id = p_turma_id)
    ),
    'por_mes', (
      select coalesce(jsonb_agg(t order by t.periodo desc), '[]'::jsonb) from (
        select c.periodo,
          coalesce(sum(c.valor), 0) as facturado,
          coalesce(sum(c.valor) filter (where c.pagado_at is not null), 0) as cobrado,
          coalesce(sum(c.valor) filter (where c.pagado_at is null), 0) as pendiente,
          (count(*) filter (where c.pagado_at is null and c.vence_at < public.hoy_py()))::int as atrasados
        from public.academia_cobros c join public.academia_alumnos a on a.id = c.alumno_id
        where public.is_admin() and (p_turma_id is null or a.turma_id = p_turma_id)
        group by c.periodo order by c.periodo desc limit 12
      ) t
    ),
    'por_turma', (
      select coalesce(jsonb_agg(t order by t.turma_nome nulls last), '[]'::jsonb) from (
        select tu.id as turma_id, tu.nome as turma_nome,
          coalesce(sum(c.valor) filter (where c.pagado_at is not null), 0) as cobrado_total,
          coalesce(sum(c.valor) filter (where c.pagado_at is null), 0) as pendiente_total,
          (count(c.id) filter (where c.pagado_at is null and c.vence_at < public.hoy_py()))::int as atrasados
        from public.academia_turmas tu
        left join public.academia_alumnos a on a.turma_id = tu.id
        left join public.academia_cobros c on c.alumno_id = a.id
        where public.is_admin()
        group by tu.id, tu.nome
      ) t
    ),
    'por_metodo', (
      select coalesce(jsonb_agg(t order by t.total desc), '[]'::jsonb) from (
        select coalesce(nullif(c.pago_metodo, ''), 'Sin especificar') as metodo, sum(c.valor) as total, count(*)::int as cantidad
        from public.academia_cobros c join public.academia_alumnos a on a.id = c.alumno_id
        where public.is_admin() and c.pagado_at is not null and (p_turma_id is null or a.turma_id = p_turma_id)
        group by 1
      ) t
    )
  )
  where public.is_admin()
$$;

-- Ya no se usan (el panel lee las tablas directo, con RLS); se borran para no dejar basura.
drop function if exists public.admin_academia_alumnos(uuid);
drop function if exists public.admin_academia_cobros(text, uuid, text);

-- ============================================================
-- Clase gratis: resumen y embudo de la página de captura
-- ============================================================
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
    'no_entraron', (select count(*) from public.inscripciones_evento where evento = p_evento and whatsapp_click_at is null and not public.es_prueba(email)),
    'hoy', (select count(*) from public.inscripciones_evento where evento = p_evento and not public.es_prueba(email)
      and (created_at at time zone 'America/Asuncion')::date = public.hoy_py()),
    'ultimos_7d', (select count(*) from public.inscripciones_evento where evento = p_evento and not public.es_prueba(email)
      and created_at > now() - interval '7 days'),
    'por_dia', (
      select coalesce(jsonb_agg(t order by t.dia), '[]'::jsonb) from (
        select (created_at at time zone 'America/Asuncion')::date as dia, count(*)::int as inscritos
        from public.inscripciones_evento
        where evento = p_evento and not public.es_prueba(email)
        group by 1
      ) t
    )
  )
  where public.is_admin()
$$;

-- Visitas de la página de captura (rastreo propio, components/Rastreo.tsx): visitantes únicos,
-- de dónde vinieron (utm_source / sitio que mandó) y por día.
create or replace function public.admin_pagina_funil(p_path text default '/clase-gratis')
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  with ev as (select * from public.page_events where path = p_path)
  select jsonb_build_object(
    'visitantes', (select count(distinct visitor_id) from ev where kind = 'view')::int,
    'vistas', (select count(*) from ev where kind = 'view')::int,
    'visitantes_hoy', (select count(distinct visitor_id) from ev where kind = 'view'
      and (created_at at time zone 'America/Asuncion')::date = public.hoy_py())::int,
    'origenes', (
      select coalesce(jsonb_agg(t order by t.visitantes desc), '[]'::jsonb) from (
        select coalesce(nullif(source, ''), 'directo') as origen,
          (count(distinct visitor_id) filter (where kind = 'view'))::int as visitantes,
          (count(distinct visitor_id) filter (where kind = 'lead'))::int as registros
        from ev group by 1 order by 2 desc limit 12
      ) t
    ),
    'por_dia', (
      select coalesce(jsonb_agg(t order by t.dia), '[]'::jsonb) from (
        select (created_at at time zone 'America/Asuncion')::date as dia,
          (count(distinct visitor_id) filter (where kind = 'view'))::int as visitantes
        from ev group by 1
      ) t
    )
  )
  where public.is_admin()
$$;
