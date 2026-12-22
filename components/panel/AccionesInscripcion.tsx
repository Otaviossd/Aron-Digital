"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { aprobarInscripcionRapida, rechazarInscripcionRapida } from "@/app/panel/acciones";
import { claseAccion, claseAccionGris } from "./ui";

// Flujo de una inscripción en el panel:
// 1) pendiente: mirás la foto del comprobante y tocás Aprobar (o Rechazar)
// 2) aprobada: aparece "Enviar recibo por WhatsApp", que abre el chat del alumno con el mensaje y el link del recibo
//    (WhatsApp muestra la imagen del recibo como vista previa).
export default function AccionesInscripcion({ id, aprobada, reciboWa, reciboUrl }: { id: string; aprobada?: boolean; reciboWa: string | null; reciboUrl: string }) {
  const router = useRouter();
  const [estado, setEstado] = useState<"idle" | "aprobada" | "rechazada" | "error">(aprobada ? "aprobada" : "idle");
  const [mensaje, setMensaje] = useState("");
  const [guardando, empezar] = useTransition();

  function hacer(tipo: "aprobar" | "rechazar") {
    if (estado === "aprobada" || estado === "rechazada") return;
    setEstado(tipo === "aprobar" ? "aprobada" : "rechazada");
    setMensaje("");
    empezar(async () => {
      const r = await (tipo === "aprobar" ? aprobarInscripcionRapida(id) : rechazarInscripcionRapida(id));
      if (!r.ok) {
        setEstado("error");
        setMensaje(r.mensaje);
        return;
      }
      router.refresh();
    });
  }

  if (estado === "aprobada") {
    return (
      <div className="flex flex-col items-start gap-2 sm:items-end">
        <p className="flex items-center gap-2 text-[14px] font-semibold text-panel-ok" role="status">
          ✓ Aprobada
          {guardando && <span className="text-[12px] font-normal text-panel-faint">guardando…</span>}
        </p>
        {!guardando &&
          (reciboWa ? (
            <a href={reciboWa} target="_blank" rel="noreferrer" className={`${claseAccion} inline-flex items-center gap-1.5`}>
              Enviar recibo por WhatsApp
            </a>
          ) : (
            <span className="text-[13px] text-panel-muted">Sin WhatsApp válido</span>
          ))}
        {!guardando && (
          <a href={reciboUrl} target="_blank" rel="noreferrer" className="text-[13px] font-medium text-panel-accent underline">
            Ver recibo
          </a>
        )}
      </div>
    );
  }
  if (estado === "rechazada") {
    return <p className="text-[14px] font-semibold text-panel-muted">✗ Rechazada</p>;
  }

  return (
    <div>
      <div className="flex gap-2">
        <button type="button" onClick={() => hacer("aprobar")} className={claseAccion}>
          Aprobar pago
        </button>
        <button type="button" onClick={() => hacer("rechazar")} className={claseAccionGris}>
          Rechazar
        </button>
      </div>
      {estado === "error" && <p className="mt-2 text-[13px] text-panel-accent">{mensaje}</p>}
    </div>
  );
}
