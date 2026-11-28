-- Turmas (cohortes) de la academia presencial: cada turma empieza en una fecha distinta y agrupa
-- alumnos. Rodar una vez en el SQL Editor de Supabase, DESPUÉS de supabase/academia-presencial.sql.

create table if not exists public.academia_turmas (
  id uuid primary key default gen_random_uuid(),
  nome text not null check (char_length(nome) <= 120),
  data_inicio date,
  activo boolean not null default true,
  notes text,
  created_at timestamptz not null default now()
);
alter table public.academia_turmas enable row level security;
drop policy if exists "academia_turmas_admin_all" on public.academia_turmas;
create policy "academia_turmas_admin_all" on public.academia_turmas
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

alter table public.academia_alumnos add column if not exists turma_id uuid references public.academia_turmas(id) on delete set null;
create index if not exists academia_alumnos_turma_idx on public.academia_alumnos (turma_id);

-- La firma de admin_academia_resumen cambia (se agrega p_turma_id), así que hay que borrar la
-- versión vieja antes de recrearla; si no, Postgres deja las dos como funciones distintas.
drop function if exists public.admin_academia_resumen(text);

create or replace function public.admin_academia_resumen(p_periodo text default to_char(now(), 'YYYY-MM'), p_turma_id uuid default null)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'activos', (
      select count(*) from public.academia_alumnos
      where activo and (p_turma_id is null or turma_id = p_turma_id)
    ),
    'facturacion_esperada', (
      select coalesce(sum(plan_valor), 0) from public.academia_alumnos
      where activo and (p_turma_id is null or turma_id = p_turma_id)
    ),
    'cobrado_periodo', (
      select coalesce(sum(c.valor), 0) from public.academia_cobros c
      join public.academia_alumnos a on a.id = c.alumno_id
      where c.periodo = p_periodo and c.pagado_at is not null and (p_turma_id is null or a.turma_id = p_turma_id)
    ),
    'pendiente_periodo', (
      select coalesce(sum(c.valor), 0) from public.academia_cobros c
      join public.academia_alumnos a on a.id = c.alumno_id
      where c.periodo = p_periodo and c.pagado_at is null and (p_turma_id is null or a.turma_id = p_turma_id)
    ),
    'atrasados', (
      select count(*) from public.academia_cobros c
      join public.academia_alumnos a on a.id = c.alumno_id
      where c.periodo = p_periodo and c.pagado_at is null and c.vence_at < current_date
        and (p_turma_id is null or a.turma_id = p_turma_id)
    ),
    'alumnos', (
      select coalesce(jsonb_agg(t order by t.name), '[]'::jsonb) from (
        select
          a.id, a.name, a.phone, a.email, a.plan_valor, a.dia_vencimento, a.activo, a.notes,
          a.turma_id, tu.nome as turma_nome,
          c.id as cobro_id, c.vence_at, c.pagado_at, c.pago_metodo
        from public.academia_alumnos a
        left join public.academia_cobros c on c.alumno_id = a.id and c.periodo = p_periodo
        left join public.academia_turmas tu on tu.id = a.turma_id
        where public.is_admin() and (p_turma_id is null or a.turma_id = p_turma_id)
      ) t
    )
  )
  where public.is_admin()
$$;

-- Lista de turmas con la cantidad de alumnos (total y activos), para el selector y la pestaña de
-- gestión de turmas del panel.
create or replace function public.admin_academia_turmas()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(jsonb_agg(t order by t.data_inicio desc nulls last, t.nome), '[]'::jsonb) from (
    select
      tu.id, tu.nome, tu.data_inicio, tu.activo, tu.notes,
      (select count(*) from public.academia_alumnos a where a.turma_id = tu.id) as alumnos_total,
      (select count(*) from public.academia_alumnos a where a.turma_id = tu.id and a.activo) as alumnos_activos
    from public.academia_turmas tu
    where public.is_admin()
  ) t
$$;
