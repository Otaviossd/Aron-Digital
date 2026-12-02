-- Permite marcar a mano, desde /panel/captacion, que un inscrito ya entró al grupo de WhatsApp
-- (botón "Ya entró"). Hace lo mismo que cuando la persona toca el botón del grupo en la página.
-- Ejecutar una vez en el SQL Editor de Supabase.

create or replace function public.marcar_entro_grupo(p_id uuid)
returns void
language sql
security definer
set search_path = public
as $$
  update public.inscripciones_evento
  set whatsapp_click_at = now()
  where id = p_id and whatsapp_click_at is null and public.is_admin();
$$;

revoke all on function public.marcar_entro_grupo(uuid) from public;
grant execute on function public.marcar_entro_grupo(uuid) to authenticated;
