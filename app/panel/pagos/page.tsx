import { Suspense } from "react";
import { redirect } from "next/navigation";
import { aprobarPago, confirmarPago, rechazarPago, revocarPago } from "@/app/panel/acciones";
import { Estado, Tarjeta, TituloBloque, Vacio, claseAccion, claseAccionGris } from "@/components/panel/ui";
import { createAdminClient } from "@/lib/supabase/admin";
import { fmtFechaHora, sesionPanel } from "@/lib/panel";

export const metadata = { title: "Pagos por transferencia" };

type Pago = { note?: string | null; id: string; created_at: string; email: string; name: string | null; phone: string | null; plan: string; amount_gs: number; amount_usd: number; comprobante_path: string; status: string };

export default function PagosPage() {
  return (
    <Suspense fallback={<div className="h-96" />}>
      <Contenido />
    </Suspense>
  );
}

async function Contenido() {
  const s = await sesionPanel();
  if (!s) redirect("/equipo");
  const admin = createAdminClient();
  const { data, error } = await admin.from("pagos_manuales").select("*").order("created_at", { ascending: false }).limit(200);
  if (error) {
    return (
      <Tarjeta className="p-6">
        <Vacio>
          Falta preparar la base de datos: corré <strong className="font-semibold text-panel-ink">supabase/pagos-transferencia.sql</strong> en el SQL Editor de Supabase y recargá.
        </Vacio>
      </Tarjeta>
    );
  }
  const pagos = (data ?? []) as Pago[];
  const urls = new Map<string, string>();
  await Promise.all(
    pagos.map(async (p) => {
      const r = await admin.storage.from("comprobantes").createSignedUrl(p.comprobante_path, 3600);
      if (r.data?.signedUrl) urls.set(p.id, r.data.signedUrl);
    }),
  );
  const pendientes = pagos.filter((p) => p.status === "pending");
  const revisar = pagos.filter((p) => p.status === "approved" && p.note === "auto");
  const resto = pagos.filter((p) => !pendientes.includes(p) && !revisar.includes(p));

  const fila = (p: Pago) => (
    <Tarjeta key={p.id} className="mb-3 p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-semibold">{p.name || p.email}</p>
          <p className="text-[13px] text-panel-muted">{p.email}{p.phone ? ` · ${p.phone}` : ""}</p>
          <p className="mt-1 text-[13px]">
            {p.plan === "trial" ? "Acceso US$1" : "Vitalicio promo US$25"} · Gs {p.amount_gs.toLocaleString("es-PY")} · <span className="text-panel-faint">{fmtFechaHora(p.created_at)}</span>
          </p>
          {urls.get(p.id) && (
            <a href={urls.get(p.id)} target="_blank" rel="noreferrer" className="mt-2 inline-block text-[13px] font-medium text-panel-accent underline">
              Ver comprobante
            </a>
          )}
        </div>
        {p.status === "pending" ? (
          <div className="flex gap-2">
            <form action={aprobarPago}>
              <input type="hidden" name="id" value={p.id} />
              <input type="hidden" name="volver" value="/panel/pagos" />
              <button className={claseAccion}>Aprobar y dar acceso</button>
            </form>
            <form action={rechazarPago}>
              <input type="hidden" name="id" value={p.id} />
              <input type="hidden" name="volver" value="/panel/pagos" />
              <button className={claseAccionGris}>Rechazar</button>
            </form>
          </div>
        ) : p.status === "approved" && p.note === "auto" ? (
          <div className="flex gap-2">
            <form action={confirmarPago}>
              <input type="hidden" name="id" value={p.id} />
              <input type="hidden" name="volver" value="/panel/pagos" />
              <button className={claseAccion}>Comprobante OK</button>
            </form>
            <form action={revocarPago}>
              <input type="hidden" name="id" value={p.id} />
              <input type="hidden" name="volver" value="/panel/pagos" />
              <button className={claseAccionGris}>Quitar acceso</button>
            </form>
          </div>
        ) : (
          <Estado tono={p.status === "approved" ? "ok" : "rojo"}>{p.status === "approved" ? "Aprobado" : "Rechazado"}</Estado>
        )}
      </div>
    </Tarjeta>
  );

  return (
    <>
      <TituloBloque>US$25 por aprobar ({pendientes.length})</TituloBloque>
      {pendientes.length ? pendientes.map(fila) : <Vacio icono="alerta">No hay pagos pendientes de aprobar.</Vacio>}
      <div className="mt-8">
        <TituloBloque>US$1 ya liberados, para revisar el comprobante ({revisar.length})</TituloBloque>
        {revisar.length ? revisar.map(fila) : <Vacio icono="alerta">Nada para revisar.</Vacio>}
      </div>
      {resto.length > 0 && (
        <div className="mt-8">
          <TituloBloque>Ya revisados</TituloBloque>
          {resto.map(fila)}
        </div>
      )}
    </>
  );
}
