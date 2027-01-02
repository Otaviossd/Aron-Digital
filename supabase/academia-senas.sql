-- Academia presencial: pagos parciales (seña) y vencimiento según el día de la primera clase.
-- Se puede correr más de una vez.
--
-- academia_cobros.pagado_gs  = cuánto pagó ya el alumno de ese cobro (seña o pagos sueltos).
--   El cobro queda "Pagado" (pagado_at) solo cuando pagado_gs llega al valor.
-- academia_alumnos.inicio    = fecha de su primera clase. No se le generan cobros de meses anteriores
--   y vence todos los meses ese mismo día.

alter table public.academia_cobros add column if not exists pagado_gs numeric not null default 0;
alter table public.academia_alumnos add column if not exists inicio date;

-- Lo ya marcado como pagado cuenta como pagado completo.
update public.academia_cobros set pagado_gs = valor where pagado_at is not null and pagado_gs < valor;

-- Coherencia: pagado completo <-> pagado_at.
create or replace function public.academia_cobro_coherente() returns trigger
language plpgsql as $$
begin
  if new.pagado_gs is null or new.pagado_gs < 0 then new.pagado_gs := 0; end if;
  if new.pagado_at is not null and new.pagado_gs < new.valor then
    new.pagado_gs := new.valor;
  elsif new.pagado_at is null and new.pagado_gs >= new.valor and new.valor > 0 then
    new.pagado_at := now();
  end if;
  return new;
end;
$$;
drop trigger if exists academia_cobro_coherente on public.academia_cobros;
create trigger academia_cobro_coherente before insert or update on public.academia_cobros
  for each row execute function public.academia_cobro_coherente();

-- Alumnos que vinieron de la inscripción web: primera clase en la semana del 11/01/2027 según el día de su turma.
update public.academia_alumnos a
set inicio = make_date(2027, 1, 11 + case split_part(i.turma_key, '-', 1)
      when 'lun' then 0 when 'mar' then 1 when 'mie' then 2 when 'jue' then 3
      when 'vie' then 4 when 'sab' then 5 when 'dom' then 6 else 0 end),
    updated_at = now()
from public.inscripciones_academia i
where i.alumno_id = a.id and i.status = 'approved' and a.inicio is null;

update public.academia_alumnos set dia_vencimento = least(28, extract(day from inicio)::int)
where inicio is not null and dia_vencimento <> least(28, extract(day from inicio)::int);

-- Su primer cobro (creado al aprobar, en el mes de la inscripción) pasa al mes de la primera clase y vence ese día.
update public.academia_cobros c
set periodo = to_char(a.inicio, 'YYYY-MM'), vence_at = a.inicio
from public.academia_alumnos a
where c.alumno_id = a.id and a.inicio is not null
  and c.periodo < to_char(a.inicio, 'YYYY-MM')
  and not exists (select 1 from public.academia_cobros c2 where c2.alumno_id = a.id and c2.periodo = to_char(a.inicio, 'YYYY-MM'));

-- Generar cobros: nunca antes del mes de la primera clase.
create or replace function public.admin_academia_generar_cobros(p_periodo text default to_char((now() at time zone 'America/Asuncion'), 'YYYY-MM'))
returns integer language plpgsql security definer set search_path to 'public' as $function$
declare v_creados int;
begin
  if not (public.is_admin() or coalesce(auth.jwt() ->> 'role', '') = 'service_role') then
    raise exception 'no autorizado';
  end if;
  insert into public.academia_cobros (alumno_id, periodo, valor, vence_at)
  select a.id, p_periodo, a.plan_valor,
    make_date(split_part(p_periodo, '-', 1)::int, split_part(p_periodo, '-', 2)::int, a.dia_vencimento)
  from public.academia_alumnos a
  where a.activo and (a.inicio is null or p_periodo >= to_char(a.inicio, 'YYYY-MM'))
  on conflict (alumno_id, periodo) do nothing;
  get diagnostics v_creados = row_count;
  return v_creados;
end;
$function$;

create or replace function public.admin_academia_marcar_pago(p_cobro_id uuid, p_metodo text default null)
returns void language plpgsql security definer set search_path to 'public' as $function$
begin
  if not public.is_admin() then raise exception 'no autorizado'; end if;
  update public.academia_cobros
  set pagado_at = now(), pagado_gs = valor, pago_metodo = coalesce(p_metodo, pago_metodo)
  where id = p_cobro_id;
end;
$function$;

-- Registra un pago (seña o resto). Suma al monto ya pagado; si llega al total, el cobro queda pagado.
create or replace function public.admin_academia_registrar_pago(p_cobro_id uuid, p_monto numeric, p_metodo text default null, p_reemplazar boolean default false)
returns jsonb language plpgsql security definer set search_path to 'public' as $function$
declare r public.academia_cobros;
begin
  if not public.is_admin() then raise exception 'no autorizado'; end if;
  if p_monto is null or p_monto < 0 then raise exception 'monto inválido'; end if;
  update public.academia_cobros
  set pagado_gs = least(valor, case when p_reemplazar then p_monto else pagado_gs + p_monto end),
      pagado_at = case when least(valor, case when p_reemplazar then p_monto else pagado_gs + p_monto end) >= valor then coalesce(pagado_at, now()) else null end,
      pago_metodo = coalesce(nullif(p_metodo, ''), pago_metodo)
  where id = p_cobro_id
  returning * into r;
  if r.id is null then raise exception 'cobro no encontrado'; end if;
  return jsonb_build_object('pagado_gs', r.pagado_gs, 'valor', r.valor, 'pagado', r.pagado_at is not null);
end;
$function$;
grant execute on function public.admin_academia_registrar_pago(uuid, numeric, text, boolean) to authenticated;

-- Resúmenes: lo cobrado es lo que entró de verdad (incluye señas); lo pendiente es lo que falta.
create or replace function public.admin_academia_financeiro(p_turma_id uuid default null)
returns jsonb language sql stable security definer set search_path to 'public' as $function$
  select jsonb_build_object(
    'totales', (
      select jsonb_build_object(
        'facturado_total', coalesce(sum(c.valor), 0),
        'cobrado_total', coalesce(sum(c.pagado_gs), 0),
        'pendiente_total', coalesce(sum(c.valor - c.pagado_gs) filter (where c.pagado_at is null), 0),
        'atrasado_total', coalesce(sum(c.valor - c.pagado_gs) filter (where c.pagado_at is null and c.vence_at < public.hoy_py()), 0)
      )
      from public.academia_cobros c join public.academia_alumnos a on a.id = c.alumno_id
      where public.is_admin() and (p_turma_id is null or a.turma_id = p_turma_id)
    ),
    'por_mes', (
      select coalesce(jsonb_agg(t order by t.periodo desc), '[]'::jsonb) from (
        select c.periodo,
          coalesce(sum(c.valor), 0) as facturado,
          coalesce(sum(c.pagado_gs), 0) as cobrado,
          coalesce(sum(c.valor - c.pagado_gs) filter (where c.pagado_at is null), 0) as pendiente,
          (count(*) filter (where c.pagado_at is null and c.vence_at < public.hoy_py()))::int as atrasados
        from public.academia_cobros c join public.academia_alumnos a on a.id = c.alumno_id
        where public.is_admin() and (p_turma_id is null or a.turma_id = p_turma_id)
        group by c.periodo order by c.periodo desc limit 12
      ) t
    ),
    'por_turma', (
      select coalesce(jsonb_agg(t order by t.turma_nome nulls last), '[]'::jsonb) from (
        select tu.id as turma_id, tu.nome as turma_nome,
          coalesce(sum(c.pagado_gs), 0) as cobrado_total,
          coalesce(sum(c.valor - c.pagado_gs) filter (where c.pagado_at is null), 0) as pendiente_total,
          (count(c.id) filter (where c.pagado_at is null and c.vence_at < public.hoy_py()))::int as atrasados
        from public.academia_turmas tu
        left join public.academia_alumnos a on a.turma_id = tu.id
        left join public.academia_cobros c on c.alumno_id = a.id
        where public.is_admin()
        group by tu.id, tu.nome
        having count(a.id) > 0
      ) t
    ),
    'por_metodo', (
      select coalesce(jsonb_agg(t order by t.total desc), '[]'::jsonb) from (
        select coalesce(nullif(c.pago_metodo, ''), 'Sin especificar') as metodo, sum(c.pagado_gs) as total, count(*)::int as cantidad
        from public.academia_cobros c join public.academia_alumnos a on a.id = c.alumno_id
        where public.is_admin() and c.pagado_gs > 0 and (p_turma_id is null or a.turma_id = p_turma_id)
        group by 1
      ) t
    )
  )
  where public.is_admin()
$function$;

create or replace function public.admin_academia_resumen(p_periodo text default to_char((now() at time zone 'America/Asuncion'), 'YYYY-MM'), p_turma_id uuid default null)
returns jsonb language sql stable security definer set search_path to 'public' as $function$
  select jsonb_build_object(
    'activos', (select count(*) from public.academia_alumnos where activo and (p_turma_id is null or turma_id = p_turma_id)),
    'inactivos', (select count(*) from public.academia_alumnos where not activo and (p_turma_id is null or turma_id = p_turma_id)),
    'facturacion_esperada', (select coalesce(sum(plan_valor), 0) from public.academia_alumnos where activo and (p_turma_id is null or turma_id = p_turma_id)),
    'cobrado_periodo', (
      select coalesce(sum(c.pagado_gs), 0) from public.academia_cobros c join public.academia_alumnos a on a.id = c.alumno_id
      where c.periodo = p_periodo and (p_turma_id is null or a.turma_id = p_turma_id)
    ),
    'pendiente_periodo', (
      select coalesce(sum(c.valor - c.pagado_gs), 0) from public.academia_cobros c join public.academia_alumnos a on a.id = c.alumno_id
      where c.periodo = p_periodo and c.pagado_at is null and (p_turma_id is null or a.turma_id = p_turma_id)
    ),
    'atrasados', (
      select count(*) from public.academia_cobros c join public.academia_alumnos a on a.id = c.alumno_id
      where c.periodo = p_periodo and c.pagado_at is null and c.vence_at < public.hoy_py() and (p_turma_id is null or a.turma_id = p_turma_id)
    ),
    'atrasados_total', (
      select count(*) from public.academia_cobros c join public.academia_alumnos a on a.id = c.alumno_id
      where c.pagado_at is null and c.vence_at < public.hoy_py() and a.activo and (p_turma_id is null or a.turma_id = p_turma_id)
    ),
    'deuda_total', (
      select coalesce(sum(c.valor - c.pagado_gs), 0) from public.academia_cobros c join public.academia_alumnos a on a.id = c.alumno_id
      where c.pagado_at is null and c.vence_at < public.hoy_py() and a.activo and (p_turma_id is null or a.turma_id = p_turma_id)
    ),
    'con_saldo', (
      select count(*) from public.academia_cobros c join public.academia_alumnos a on a.id = c.alumno_id
      where c.pagado_at is null and c.pagado_gs > 0 and a.activo and (p_turma_id is null or a.turma_id = p_turma_id)
    ),
    'saldo_total', (
      select coalesce(sum(c.valor - c.pagado_gs), 0) from public.academia_cobros c join public.academia_alumnos a on a.id = c.alumno_id
      where c.pagado_at is null and c.pagado_gs > 0 and a.activo and (p_turma_id is null or a.turma_id = p_turma_id)
    ),
    'cobros_generados', (
      select count(*) from public.academia_cobros c join public.academia_alumnos a on a.id = c.alumno_id
      where c.periodo = p_periodo and (p_turma_id is null or a.turma_id = p_turma_id)
    ),
    'nuevos_30d', (select count(*) from public.academia_alumnos where created_at > now() - interval '30 days' and (p_turma_id is null or turma_id = p_turma_id)),
    'de_clase_gratis', (select count(*) from public.academia_alumnos where origen = 'Clase gratis' and (p_turma_id is null or turma_id = p_turma_id))
  )
  where public.is_admin()
$function$;

create or replace function public.admin_academia_turmas(p_periodo text default to_char((now() at time zone 'America/Asuncion'), 'YYYY-MM'))
returns jsonb language sql stable security definer set search_path to 'public' as $function$
  select coalesce(jsonb_agg(t order by t.activo desc, t.data_inicio desc nulls last, t.nome), '[]'::jsonb) from (
    select
      tu.id, tu.nome, tu.data_inicio, tu.horario, tu.activo, tu.notes,
      count(a.id)::int as alumnos_total,
      (count(a.id) filter (where a.activo))::int as alumnos_activos,
      coalesce(sum(a.plan_valor) filter (where a.activo), 0) as facturacion_esperada,
      (select coalesce(sum(c.pagado_gs), 0) from public.academia_cobros c join public.academia_alumnos a2 on a2.id = c.alumno_id
        where a2.turma_id = tu.id and c.periodo = p_periodo) as cobrado_periodo,
      (select count(*) from public.academia_cobros c join public.academia_alumnos a2 on a2.id = c.alumno_id
        where a2.turma_id = tu.id and a2.activo and c.pagado_at is null and c.vence_at < public.hoy_py())::int as atrasados
    from public.academia_turmas tu
    left join public.academia_alumnos a on a.turma_id = tu.id
    where public.is_admin()
    group by tu.id
  ) t
$function$;

-- Marca para revisar a mano (foto que no se entiende, confirmar si pagó todo o solo seña).
alter table public.inscripciones_academia add column if not exists revisar boolean not null default false;
