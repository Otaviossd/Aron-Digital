"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { aprobarInscripcionRapida, rechazarInscripcionRapida } from "@/app/panel/acciones";
import { claseAccion, claseAccionGris } from "./ui";

// Aprobar / Rechazar al instante: la tarjeta cambia en el momento del toque y el guardado ocurre por detrás.
// Si algo falla, vuelven los botones con el motivo.
export default function AccionesInscripcion({ id }: { id: string }) {
  const router = useRouter();
  const [estado, setEstado] = useState<"idle" | "aprobada" | "rechazada" | "error">("idle");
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
      setMensaje(r.mensaje);
      router.refresh();
    });
  }

  if (estado === "aprobada" || estado === "rechazada") {
    return (
      <p className={`flex items-center gap-2 text-[14px] font-semibold ${estado === "aprobada" ? "text-panel-ok" : "text-panel-muted"}`} role="status">
        {estado === "aprobada" ? "✓ Aprobada" : "✗ Rechazada"}
        {guardando && <span className="text-[12px] font-normal text-panel-faint">guardando…</span>}
      </p>
    );
  }

  return (
    <div>
      <div className="flex gap-2">
        <button type="button" onClick={() => hacer("aprobar")} className={claseAccion}>
          Aprobar
        </button>
        <button type="button" onClick={() => hacer("rechazar")} className={claseAccionGris}>
          Rechazar
        </button>
      </div>
      {estado === "error" && <p className="mt-2 text-[13px] text-panel-accent">{mensaje}</p>}
    </div>
  );
}
