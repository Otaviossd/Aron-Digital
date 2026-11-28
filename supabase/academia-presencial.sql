-- Sistema de la Academia (presencial): alumnos activos, cobros mensuales y resumen para el nuevo
-- panel blanco (/panel). Separado del curso digital (ese sigue usando "subscriptions"), porque acá
-- no hay Hotmart: el pago se cobra por transferencia/alias y la secretaria lo marca a mano.
-- Rodar una vez en el SQL Editor de Supabase, DESPUÉS de correr supabase/schema.sql (usa is_admin()
-- y public.admins, que ya existen ahí).

-- ============================================================
-- Roles: quién entra solo al /panel (secretaria) y quién entra también al /admin completo (admin)
-- ============================================================
alter table public.admins add column if not exists role text not null default 'admin' check (role in ('admin', 'secretaria'));

-- Admin "completo" (ve /admin: finanzas, contenido, email marketing, etc). Las filas viejas (sin role
-- definido todavía cuando se agregó la columna) ya quedan en 'admin' por el default de arriba.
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
-- Alumnos de la academia presencial
-- ============================================================
create table if not exists public.academia_alumnos (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) <= 120),
  phone text, -- WhatsApp, con código de país (+595...)
  email text,
  -- Cuota mensual en guaraníes (ej. 300000). Se puede cambiar por alumno (becas, planes distintos).
  plan_valor numeric not null check (plan_valor >= 0),
  -- Día del mes en que vence la cuota (1 a 28, para que exista en todos los meses).
  dia_vencimento int not null default 10 check (dia_vencimento between 1 and 28),
  activo boolean not null default true,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists academia_alumnos_activo_idx on public.academia_alumnos (activo);
alter table public.academia_alumnos enable row level security;
drop policy if exists "academia_alumnos_admin_all" on public.academia_alumnos;
create policy "academia_alumnos_admin_all" on public.academia_alumnos
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- ============================================================
-- Cobros: una fila por alumno y por mes (periodo = 'AAAA-MM'). Se generan solas (ver
-- admin_academia_generar_cobros) y la secretaria las marca como pagadas a mano.
-- ============================================================
create table if not exists public.academia_cobros (
  id uuid primary key default gen_random_uuid(),
  alumno_id uuid not null references public.academia_alumnos(id) on delete cascade,
  periodo text not null check (periodo ~ '^\d{4}-\d{2}$'),
  valor numeric not null,
  vence_at date not null,
  pagado_at timestamptz,
  -- cómo se registró el pago (transferencia, efectivo, alias...), texto libre de la secretaria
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
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- Genera (si faltan) los cobros del período pedido (por defecto, el mes actual) para cada alumno
-- activo. Es seguro llamarla de nuevo: la restricción unique (alumno_id, periodo) evita duplicar.
create or replace function public.admin_academia_generar_cobros(p_periodo text default to_char(now(), 'YYYY-MM'))
returns int
language plpgsql
security definer
set search_path = public
as $$
declare
  v_creados int;
begin
  if not public.is_admin() then
    raise exception 'no autorizado';
  end if;

  insert into public.academia_cobros (alumno_id, periodo, valor, vence_at)
  select
    a.id,
    p_periodo,
    a.plan_valor,
    make_date(split_part(p_periodo, '-', 1)::int, split_part(p_periodo, '-', 2)::int, a.dia_vencimento)
  from public.academia_alumnos a
  where a.activo
  on conflict (alumno_id, periodo) do nothing;

  get diagnostics v_creados = row_count;
  return v_creados;
end;
$$;

-- Resumen para el panel: alumnos activos, facturación esperada del mes, cobrado y pendiente del
-- período actual, y la lista de alumnos con el estado de su cobro del mes.
create or replace function public.admin_academia_resumen(p_periodo text default to_char(now(), 'YYYY-MM'))
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'activos', (select count(*) from public.academia_alumnos where activo),
    'facturacion_esperada', (select coalesce(sum(plan_valor), 0) from public.academia_alumnos where activo),
    'cobrado_periodo', (select coalesce(sum(valor), 0) from public.academia_cobros where periodo = p_periodo and pagado_at is not null),
    'pendiente_periodo', (select coalesce(sum(valor), 0) from public.academia_cobros where periodo = p_periodo and pagado_at is null),
    'atrasados', (select count(*) from public.academia_cobros where periodo = p_periodo and pagado_at is null and vence_at < current_date),
    'alumnos', (
      select coalesce(jsonb_agg(t order by t.name), '[]'::jsonb) from (
        select
          a.id, a.name, a.phone, a.email, a.plan_valor, a.dia_vencimento, a.activo, a.notes,
          c.id as cobro_id, c.vence_at, c.pagado_at, c.pago_metodo
        from public.academia_alumnos a
        left join public.academia_cobros c on c.alumno_id = a.id and c.periodo = p_periodo
        where public.is_admin()
      ) t
    )
  )
  where public.is_admin()
$$;

-- Marca un cobro como pagado (o lo des-marca, si se pasa null). Separado del update directo para
-- poder agregar reglas después (ej. mandar un email de "gracias por tu pago") sin tocar el cliente.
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
