-- Financiero de la academia presencial (separado de la gestión de alumnos/turmas) + funil más
-- completo de la clase gratis. Rodar una vez en el SQL Editor de Supabase, DESPUÉS de
-- academia-presencial.sql y academia-turmas.sql.

-- ============================================================
-- Roster de alumnos (sin datos de cobros): lo que usa la pestaña "Alumnos y turmas", que ahora
-- queda separada por completo de Financiero.
-- ============================================================
create or replace function public.admin_academia_alumnos(p_turma_id uuid default null)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(jsonb_agg(t order by t.name), '[]'::jsonb) from (
    select
      a.id, a.name, a.phone, a.email, a.plan_valor, a.dia_vencimento, a.activo, a.notes,
      a.turma_id, tu.nome as turma_nome
    from public.academia_alumnos a
    left join public.academia_turmas tu on tu.id = a.turma_id
    where public.is_admin() and (p_turma_id is null or a.turma_id = p_turma_id)
  ) t
$$;

-- ============================================================
-- Financiero: totales históricos, tendencia por mes, por turma y por método de pago.
-- ============================================================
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
        'atrasado_total', coalesce(sum(c.valor) filter (where c.pagado_at is null and c.vence_at < current_date), 0)
      )
      from public.academia_cobros c
      join public.academia_alumnos a on a.id = c.alumno_id
      where public.is_admin() and (p_turma_id is null or a.turma_id = p_turma_id)
    ),
    'por_mes', (
      select coalesce(jsonb_agg(t order by t.periodo desc), '[]'::jsonb) from (
        select
          c.periodo,
          sum(c.valor) as facturado,
          sum(c.valor) filter (where c.pagado_at is not null) as cobrado,
          sum(c.valor) filter (where c.pagado_at is null) as pendiente,
          count(*) filter (where c.pagado_at is null and c.vence_at < current_date) as atrasados
        from public.academia_cobros c
        join public.academia_alumnos a on a.id = c.alumno_id
        where public.is_admin() and (p_turma_id is null or a.turma_id = p_turma_id)
        group by c.periodo
        order by c.periodo desc
        limit 12
      ) t
    ),
    'por_turma', (
      select coalesce(jsonb_agg(t order by t.turma_nome nulls last), '[]'::jsonb) from (
        select
          tu.id as turma_id, tu.nome as turma_nome,
          coalesce(sum(c.valor) filter (where c.pagado_at is not null), 0) as cobrado_total,
          coalesce(sum(c.valor) filter (where c.pagado_at is null), 0) as pendiente_total,
          coalesce(count(*) filter (where c.pagado_at is null and c.vence_at < current_date), 0) as atrasados
        from public.academia_turmas tu
        left join public.academia_alumnos a on a.turma_id = tu.id
        left join public.academia_cobros c on c.alumno_id = a.id
        where public.is_admin()
        group by tu.id, tu.nome
      ) t
    ),
    'por_metodo', (
      select coalesce(jsonb_agg(t order by t.total desc), '[]'::jsonb) from (
        select
          coalesce(c.pago_metodo, 'No especificado') as metodo,
          sum(c.valor) as total,
          count(*) as cantidad
        from public.academia_cobros c
        join public.academia_alumnos a on a.id = c.alumno_id
        where public.is_admin() and c.pagado_at is not null and (p_turma_id is null or a.turma_id = p_turma_id)
        group by coalesce(c.pago_metodo, 'No especificado')
      ) t
    )
  )
  where public.is_admin()
$$;

-- Lista de cobros con filtros (período, turma, estado), para la pestaña Financiero. Devuelve hasta
-- 500 filas, las más próximas a vencer primero.
create or replace function public.admin_academia_cobros(p_periodo text default null, p_turma_id uuid default null, p_status text default null)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(jsonb_agg(t order by t.vence_at desc, t.alumno_nome), '[]'::jsonb) from (
    select
      c.id, c.periodo, c.valor, c.vence_at, c.pagado_at, c.pago_metodo,
      a.id as alumno_id, a.name as alumno_nome, a.phone as alumno_phone,
      tu.id as turma_id, tu.nome as turma_nome
    from public.academia_cobros c
    join public.academia_alumnos a on a.id = c.alumno_id
    left join public.academia_turmas tu on tu.id = a.turma_id
    where public.is_admin()
      and (p_periodo is null or c.periodo = p_periodo)
      and (p_turma_id is null or a.turma_id = p_turma_id)
      and (
        p_status is null
        or (p_status = 'pagado' and c.pagado_at is not null)
        or (p_status = 'atrasado' and c.pagado_at is null and c.vence_at < current_date)
        or (p_status = 'pendiente' and c.pagado_at is null and c.vence_at >= current_date)
      )
    order by c.vence_at desc
    limit 500
  ) t
$$;

-- ============================================================
-- Funil de la clase gratis más completo: cuántos no entraron al grupo todavía (con lista, para
-- poder llamarlos/mandarles WhatsApp) y la curva de inscripciones por día.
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
    'ultimos', (
      select coalesce(jsonb_agg(t order by t.created_at desc), '[]'::jsonb) from (
        select name, email, phone, created_at, whatsapp_click_at
        from public.inscripciones_evento
        where evento = p_evento and not public.es_prueba(email)
        order by created_at desc limit 20
      ) t
    ),
    'pendientes_grupo', (
      select coalesce(jsonb_agg(t order by t.created_at desc), '[]'::jsonb) from (
        select name, email, phone, created_at
        from public.inscripciones_evento
        where evento = p_evento and whatsapp_click_at is null and not public.es_prueba(email)
        order by created_at desc limit 50
      ) t
    ),
    'por_dia', (
      select coalesce(jsonb_agg(t order by t.dia), '[]'::jsonb) from (
        select created_at::date as dia, count(*) as inscritos
        from public.inscripciones_evento
        where evento = p_evento and not public.es_prueba(email)
        group by created_at::date
        order by created_at::date
      ) t
    )
  )
  where public.is_admin()
$$;
