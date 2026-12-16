import { redirect } from "next/navigation";
import FormClave from "@/components/panel/FormClave";
import { Encabezado, Tarjeta } from "@/components/panel/ui";
import { sesionPanel } from "@/lib/panel";

export const metadata = { title: "Mi acceso" };

export default async function CuentaPage() {
  const s = await sesionPanel();
  if (!s) redirect("/equipo");
  return (
    <Tarjeta>
      <Encabezado icono="admin" titulo="Mi acceso" sub={s.email} />
      <div className="px-5 py-6 sm:px-6">
        <h2 className="mb-1 text-[15px] font-semibold text-panel-ink">Contraseña del panel</h2>
        <p className="mb-5 max-w-lg text-[13px] leading-relaxed text-panel-muted">
          Definí una contraseña para entrar al panel sin depender del email. Solo vos la conocés: no se muestra ni se guarda en texto legible.
        </p>
        <FormClave />
      </div>
    </Tarjeta>
  );
}
