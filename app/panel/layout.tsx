import { Suspense } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { BRAND } from "@/lib/config";
import PanelSidebar from "@/components/panel/PanelSidebar";

export default function PanelLayout({ children }: LayoutProps<"/panel">) {
  return (
    <Suspense fallback={<div className="min-h-screen bg-panel-bg" />}>
      <Guard>{children}</Guard>
    </Suspense>
  );
}

async function Guard({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/equipo");

  // Cualquier fila en "admins" entra acá (admin o secretaria); /admin completo pide is_admin_full.
  const { data: esAdmin } = await supabase.rpc("is_admin");
  if (esAdmin !== true) redirect("/equipo");

  // Si is_admin_full todavía no existe (falta correr supabase/academia-presencial.sql), no ocultamos
  // el link al admin completo: mejor mostrarlo de más que esconderlo por un error de la función.
  const { data: full, error: errFull } = await supabase.rpc("is_admin_full");
  const esAdminCompleto = errFull ? true : full === true;

  return (
    <div className="min-h-screen bg-panel-bg text-panel-ink">
      <PanelSidebar brand={BRAND} email={user.email ?? ""} esAdminCompleto={esAdminCompleto} />
      <div className="lg:pl-60">
        <div className="mx-auto max-w-6xl px-5 py-10 pt-20 lg:px-10 lg:pt-10">{children}</div>
      </div>
    </div>
  );
}
