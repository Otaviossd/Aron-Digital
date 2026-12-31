import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { EVENTO } from "@/lib/config";
import { ETIQUETA_ROL, sesionPanel } from "@/lib/panel";
import PanelSidebar from "@/components/panel/PanelSidebar";
import PanelTopbar from "@/components/panel/PanelTopbar";
import { ProveedorNavegacion, ZonaContenido } from "@/components/panel/Navegacion";

export const metadata: Metadata = {
  title: { default: "Panel · La Nueva Ola", template: "%s · Panel" },
  robots: { index: false, follow: false },
};

export default function PanelLayout({ children }: LayoutProps<"/panel">) {
  return (
    <Suspense fallback={<div className="min-h-screen bg-panel-bg" />}>
      <Guard>{children}</Guard>
    </Suspense>
  );
}

async function Guard({ children }: { children: React.ReactNode }) {
  // El proxy (proxy.ts) ya manda a /equipo a quien no tiene sesión; acá se confirma que esté en
  // public.admins (admin o secretaria).
  const s = await sesionPanel();
  if (!s) redirect("/equipo");

  // Números de los avisos de la barra de arriba. Si falta correr supabase/panel.sql, quedan en 0.
  const [{ data: aca }, { data: evt }] = await Promise.all([
    s.supabase.rpc("admin_academia_resumen"),
    s.supabase.rpc("admin_evento", { p_evento: EVENTO.slug }),
  ]);
  const atrasados = Number((aca as { atrasados_total?: number } | null)?.atrasados_total ?? 0);
  const sinGrupo = Number((evt as { no_entraron?: number } | null)?.no_entraron ?? 0);

  return (
    <ProveedorNavegacion>
    <div className="panel-raiz min-h-screen bg-panel-bg font-sans text-panel-ink print:bg-white">
      <PanelSidebar email={s.email} rolEtiqueta={ETIQUETA_ROL[s.rol]} esAdminCompleto={s.rol === "admin"} />
      <div className="lg:pl-[264px] print:pl-0">
        <PanelTopbar atrasados={atrasados} sinGrupo={sinGrupo} />
        <main className="mx-auto max-w-[1280px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8 print:p-0">
          <ZonaContenido>{children}</ZonaContenido>
        </main>
      </div>
    </div>
    </ProveedorNavegacion>
  );
}
