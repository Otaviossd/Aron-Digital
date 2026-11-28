-- Funil de la página de ventas de US$1 para /admin (Resumen): cuántos entraron, cuántos dejaron sus
-- datos y pasaron al checkout, y cuántos compraron. Se puede correr varias veces.
-- Usa page_events, leads y subscriptions (ya existen) y es_prueba() para no contar emails de prueba.

create or replace function public.admin_funil_trial_pagina(p_days int default 30)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  with d as (select now() - make_interval(days => least(greatest(p_days, 1), 3650)) as desde),
  ev as (
    select visitor_id, kind from public.page_events, d
    where path = '/ventas' and created_at > d.desde
  )
  select jsonb_build_object(
    'visitantes', (select count(distinct visitor_id) from ev where kind = 'view')::int,
    'checkout', (select count(distinct visitor_id) from ev where kind = 'checkout')::int,
    'contactos', (select count(*) from public.leads l, d
      where l.checkout_at is not null and l.checkout_at > d.desde and not public.es_prueba(l.email))::int,
    'compraron', (select count(*) from public.subscriptions s, d
      where s.plan = 'trial' and s.refunded_at is null and s.purchased_at > d.desde and not public.es_prueba(s.email))::int
  )
  where public.is_admin()
$$;

-- Mismo funil pero entre dos fechas elegidas (hora de Paraguay, ambas incluidas).
create or replace function public.admin_funil_trial_pagina(p_desde date, p_hasta date)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  with d as (
    select (p_desde::timestamp at time zone 'America/Asuncion') as desde,
           ((p_hasta + 1)::timestamp at time zone 'America/Asuncion') as hasta
  ),
  ev as (
    select visitor_id, kind from public.page_events, d
    where path = '/ventas' and created_at >= d.desde and created_at < d.hasta
  )
  select jsonb_build_object(
    'visitantes', (select count(distinct visitor_id) from ev where kind = 'view')::int,
    'checkout', (select count(distinct visitor_id) from ev where kind = 'checkout')::int,
    'contactos', (select count(*) from public.leads l, d
      where l.checkout_at is not null and l.checkout_at >= d.desde and l.checkout_at < d.hasta and not public.es_prueba(l.email))::int,
    'compraron', (select count(*) from public.subscriptions s, d
      where s.plan = 'trial' and s.refunded_at is null and s.purchased_at >= d.desde and s.purchased_at < d.hasta and not public.es_prueba(s.email))::int
  )
  where public.is_admin()
$$;
