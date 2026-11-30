-- Libera para quien entró por US$1 las 2 primeras clases del Módulo 2 ("Introducción" y "Huesos del cráneo").
-- Problema anterior: las clases estaban marcadas, pero el Módulo 2 seguía bloqueado para el trial y
-- la plataforma no lista las clases de un módulo bloqueado, así que nunca aparecían.
-- Ahora un módulo se abre para el trial si está incluido entero o si tiene al menos una clase incluida;
-- dentro, solo se abren las clases marcadas y el resto queda con candado. Se puede correr varias veces.

-- 1) Deja marcadas SOLO las 2 primeras clases del Módulo 2.
update public.lessons l set incluido_en_prueba = (l.title in ('Introducción', 'Huesos del cráneo'))
from public.modules m
where l.module_id = m.id and m.position = 2;

-- 2) El módulo se abre para el trial si tiene alguna clase incluida (el resto de planes no cambia).
create or replace function public.module_unlock_at(p_module_id uuid)
returns timestamptz
language sql
stable
security definer
set search_path = public
as $$
  select case
    when public.is_admin() then now() - interval '1 second'
    when public.es_trial() then (
      case when m.incluido_en_prueba
             or exists (select 1 from public.lessons x where x.module_id = m.id and x.incluido_en_prueba)
        then now() - interval '1 second' else null end
    )
    else (
      select greatest(
        sub.purchased_at + (m.unlock_after_days * interval '1 day'),
        coalesce(m.unlock_at_min, sub.purchased_at + (m.unlock_after_days * interval '1 day'))
      )
      from public.current_subscription() sub
      where sub.id is not null
    )
  end
  from public.modules m
  where m.id = p_module_id
$$;

-- 3) Verificación: tienen que salir 2 clases marcadas en el Módulo 2.
select l.position, l.title, l.incluido_en_prueba
from public.lessons l join public.modules m on m.id = l.module_id
where m.position = 2 order by l.position;
