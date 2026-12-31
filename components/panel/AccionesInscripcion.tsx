"use client";

import { useState, useTransition } from "react";
import { aprobarInscripcionRapida, rechazarInscripcionRapida } from "@/app/panel/acciones";
import { accionEnCurso, avisar } from "./Navegacion";
import { claseAccion, claseAccionGris } from "./ui";

const fmtGs = (n: number) => `Gs ${Math.round(n).toLocaleString("es-PY").replace(/,/g, ".")}`;
const soloNumero = (v: string) => Number(v.replace(/[^\d]/g, "") || "0");

// Flujo de una inscripción en el panel:
// 1) pendiente: mirás la foto del comprobante, ponés cuánto pagó (si mandó solo una seña, ese monto) y tocás Aprobar
// 2) aprobada: aparece "Enviar recibo por WhatsApp", que abre el chat del alumno con el mensaje y el link del recibo.
export default function AccionesInscripcion({ id, aprobada, reciboWa, reciboUrl, total }: { id: string; aprobada?: boolean; reciboWa: string | null; reciboUrl: string; total: number }) {
  const [estado, setEstado] = useState<"idle" | "aprobada" | "rechazada">(aprobada ? "aprobada" : "idle");
  const [monto, setMonto] = useState(String(total));
  const [confirmarRechazo, setConfirmarRechazo] = useState(false);
  const [guardando, empezar] = useTransition();
  const pago = Math.min(total, soloNumero(monto));
  const esSena = pago < total;

  function hacer(tipo: "aprobar" | "rechazar") {
    if (estado !== "idle") return;
    if (tipo === "aprobar" && pago <= 0) return avisar("Poné cuánto pagó según el comprobante.", true);
    setEstado(tipo === "aprobar" ? "aprobada" : "rechazada");
    accionEnCurso(1);
    empezar(async () => {
      try {
        const r = await (tipo === "aprobar" ? aprobarInscripcionRapida(id, pago) : rechazarInscripcionRapida(id));
        avisar(r.mensaje, !r.ok);
        if (!r.ok) setEstado("idle");
      } catch {
        setEstado("idle");
        avisar("No se pudo guardar. Revisá la conexión y probá de nuevo.", true);
      } finally {
        accionEnCurso(-1);
      }
    });
  }

  if (estado === "aprobada") {
    return (
      <div className="flex flex-col items-start gap-2 sm:items-end">
        <p className="flex items-center gap-2 text-[14px] font-semibold text-panel-ok" role="status">
          ✓ Aprobada
          {guardando && <span className="text-[12px] font-normal text-panel-faint">guardando…</span>}
        </p>
        {reciboWa ? (
          <a href={reciboWa} target="_blank" rel="noreferrer" className={`${claseAccion} inline-flex items-center gap-1.5`}>
            Enviar recibo por WhatsApp
          </a>
        ) : (
          <span className="text-[13px] text-panel-muted">Sin WhatsApp válido</span>
        )}
        <a href={reciboUrl} target="_blank" rel="noreferrer" className="text-[13px] font-medium text-panel-accent underline">
          Ver recibo
        </a>
      </div>
    );
  }
  if (estado === "rechazada") {
    return <p className="text-[14px] font-semibold text-panel-muted">✗ Rechazada {guardando && <span className="text-[12px] font-normal text-panel-faint">guardando…</span>}</p>;
  }

  return (
    <form
      className="flex w-full max-w-[300px] flex-col gap-2 sm:items-end"
      onSubmit={(e) => {
        e.preventDefault();
        hacer("aprobar");
      }}
    >
      <label className="w-full text-[12px] font-semibold text-panel-ink sm:text-right">
        ¿Cuánto pagó según el comprobante?
        <span className="relative mt-1 block">
          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[12px] font-normal text-panel-faint">Gs</span>
          <input
            inputMode="numeric"
            value={monto ? soloNumero(monto).toLocaleString("es-PY").replace(/,/g, ".") : ""}
            onChange={(e) => setMonto(e.target.value)}
            onFocus={(e) => e.target.select()}
            className="h-10 w-full rounded-lg border border-panel-line-strong bg-panel-card pl-9 pr-3 text-right text-[14px] font-medium tabular-nums outline-none focus:border-panel-accent focus:ring-4 focus:ring-panel-accent/10"
          />
        </span>
      </label>
      <p className="text-[12px] text-panel-muted sm:text-right">
        {esSena ? (
          <>
            Seña: queda debiendo <strong className="text-panel-warn">{fmtGs(total - pago)}</strong> para su primera clase.
          </>
        ) : (
          <>Pagó todo ({fmtGs(total)}).</>
        )}
      </p>
      <div className="flex gap-2">
        <button type="submit" className={claseAccion}>
          {esSena ? "Aprobar con seña" : "Aprobar pago"}
        </button>
        {confirmarRechazo ? (
          <button type="button" onClick={() => hacer("rechazar")} className={`${claseAccionGris} border-panel-accent/40 text-panel-accent`}>
            ¿Seguro? Rechazar
          </button>
        ) : (
          <button type="button" onClick={() => setConfirmarRechazo(true)} className={claseAccionGris}>
            Rechazar
          </button>
        )}
      </div>
    </form>
  );
}
