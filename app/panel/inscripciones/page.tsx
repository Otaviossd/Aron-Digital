import { Suspense } from "react";
import { redirect } from "next/navigation";
import { aprobarInscripcion, rechazarInscripcion } from "@/app/panel/acciones";
import { Estado, Tarjeta, TituloBloque, Vacio, claseAccion, claseAccionGris } from "@/components/panel/ui";
import { createAdminClient } from "@/lib/supabase/admin";
import { fmtFechaHora, sesionPanel, waLink } from "@/lib/panel";
import { TURMAS, fmtGs } from "@/lib/turmas";

export const metadata = { title: "Inscripciones a la academia" };

type Ins = {
  id: string;
  created_at: string;
  nombre: string;
  email: string;
  phone: string | null;
  turma_key: string;
  turma_label: string;
  mensualidad_gs: number;
  matricula_gs: number;
  total_gs: number;
  comprobante_path: string;
  status: string;
};

export default function InscripcionesPage() {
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
  const { data, error } = await admin.from("inscripciones_academia").select("*").order("created_at", { ascending: false }).limit(300);
  if (error) {
    return (
      <Tarjeta className="p-6">
        <Vacio>
          Falta preparar la base de datos: corré <strong className="font-semibold text-panel-ink">supabase/inscripciones-academia.sql</strong> en el SQL Editor de Supabase y recargá.
        </Vacio>
      </Tarjeta>
    );
  }
  const filas = (data ?? []) as Ins[];
  const urls = new Map<string, string>();
  await Promise.all(
    filas.map(async (p) => {
      const r = await admin.storage.from("comprobantes").createSignedUrl(p.comprobante_path, 3600);
      if (r.data?.signedUrl) urls.set(p.id, r.data.signedUrl);
    }),
  );
  const pendientes = filas.filter((p) => p.status === "pending");
  const resto = filas.filter((p) => p.status !== "pending");
  const ocupadas = new Map<string, number>();
  for (const f of filas) if (f.status !== "rejected") ocupadas.set(f.turma_key, (ocupadas.get(f.turma_key) ?? 0) + 1);
  const conLugares = TURMAS.filter((t) => (ocupadas.get(t.key) ?? 0) > 0);

  const fila = (p: Ins) => (
    <Tarjeta key={p.id} className="mb-3 p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-semibold">{p.nombre}</p>
          <p className="text-[13px] text-panel-muted">
            {p.email}
            {p.phone ? ` · ${p.phone}` : ""}
          </p>
          <p className="mt-1 text-[13px]">
            {p.turma_label} · {fmtGs(p.total_gs)}
            {p.matricula_gs === 0 ? " (sin matrícula)" : ` (incluye matrícula ${fmtGs(p.matricula_gs)})`} · <span className="text-panel-faint">{fmtFechaHora(p.created_at)}</span>
          </p>
          <div className="mt-2 flex gap-4 text-[13px] font-medium">
            {urls.get(p.id) && (
              <a href={urls.get(p.id)} target="_blank" rel="noreferrer" className="text-panel-accent underline">
                Ver comprobante
              </a>
            )}
            {waLink(p.phone) && (
              <a href={waLink(p.phone)!} target="_blank" rel="noreferrer" className="text-panel-accent underline">
                WhatsApp
              </a>
            )}
          </div>
        </div>
        {p.status === "pending" ? (
          <div className="flex gap-2">
            <form action={aprobarInscripcion}>
              <input type="hidden" name="id" value={p.id} />
              <input type="hidden" name="volver" value="/panel/inscripciones" />
              <button className={claseAccion}>Aprobar</button>
            </form>
            <form action={rechazarInscripcion}>
              <input type="hidden" name="id" value={p.id} />
              <input type="hidden" name="volver" value="/panel/inscripciones" />
              <button className={claseAccionGris}>Rechazar</button>
            </form>
          </div>
        ) : (
          <Estado tono={p.status === "approved" ? "ok" : "rojo"}>{p.status === "approved" ? "Aprobada" : "Rechazada"}</Estado>
        )}
      </div>
    </Tarjeta>
  );

  return (
    <>
      <TituloBloque>Por aprobar ({pendientes.length})</TituloBloque>
      {pendientes.length ? pendientes.map(fila) : <Vacio icono="alerta">No hay inscripciones pendientes.</Vacio>}

      <div className="mt-8">
        <TituloBloque>Lugares ocupados por turma</TituloBloque>
        {conLugares.length ? (
          <Tarjeta className="grid gap-x-6 gap-y-1 p-4 text-[13px] sm:grid-cols-2">
            {conLugares.map((t) => (
              <p key={t.key} className="flex justify-between gap-3">
                <span>{t.label}</span>
                <span className="font-semibold">
                  {ocupadas.get(t.key)} / {t.cupos}
                </span>
              </p>
            ))}
          </Tarjeta>
        ) : (
          <Vacio icono="alerta">Todavía no hay inscripciones.</Vacio>
        )}
      </div>

      {resto.length > 0 && (
        <div className="mt-8">
          <TituloBloque>Ya revisadas</TituloBloque>
          {resto.map(fila)}
        </div>
      )}
    </>
  );
}
