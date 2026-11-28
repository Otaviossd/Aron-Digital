import type { SupabaseClient } from "@supabase/supabase-js";

// Para onde cada pessoa vai depois de entrar: quem está em public.admins (admin ou secretaria) cai
// no /panel (la Academia: curso digital + academia presencial + eventos, todo en un lugar); desde
// ahí, un admin "completo" tiene el link al /admin viejo (plataforma, email marketing, finanzas...).
// Quien no es admin (un alumno) cae en /aulas.
export async function rutaInicial(supabase: SupabaseClient): Promise<"/panel" | "/aulas"> {
  const { data } = await supabase.rpc("is_admin");
  return data === true ? "/panel" : "/aulas";
}
