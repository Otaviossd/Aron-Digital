"use client";

import { useState, useSyncExternalStore } from "react";
import Icono from "./Icono";

const TZ = "America/Asuncion";

// Fecha y hora de Paraguay en la barra de arriba. Se pinta recién en el navegador para no
// chocar con la hora del servidor.
export function FechaHora() {
  // Minuto actual (número estable entre renders); en el servidor, null.
  const minuto = useSyncExternalStore(
    (avisar) => {
      const t = setInterval(avisar, 15000);
      return () => clearInterval(t);
    },
    () => Math.floor(Date.now() / 60000),
    () => null,
  );
  const ahora = minuto === null ? null : new Date(minuto * 60000);
  const fecha = ahora
    ? ahora.toLocaleDateString("es-PY", { timeZone: TZ, weekday: "short", day: "2-digit", month: "short", year: "numeric" }).replace(/^\w/, (c) => c.toUpperCase())
    : "";
  const hora = ahora ? ahora.toLocaleTimeString("es-PY", { timeZone: TZ, hour: "2-digit", minute: "2-digit" }) : "";
  const pill = "hidden h-9 items-center gap-2 rounded-full border border-panel-line-strong bg-panel-card px-3.5 text-[13px] text-panel-muted sm:inline-flex";
  return (
    <>
      <span className={`${pill} min-w-[11.5rem]`}>
        <Icono n="calendario" className="h-4 w-4 text-panel-faint" />
        <span suppressHydrationWarning>{fecha}</span>
      </span>
      <span className={`${pill} min-w-[5.5rem] tabular-nums`}>
        <Icono n="reloj" className="h-4 w-4 text-panel-faint" />
        <span suppressHydrationWarning>{hora}</span>
      </span>
    </>
  );
}

export function BotonImprimir() {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-full border border-panel-line-strong bg-panel-card px-4 text-[13px] font-medium text-panel-ink transition hover:border-panel-faint"
    >
      <Icono n="imprimir" className="h-4 w-4" /> Imprimir
    </button>
  );
}

export function BotonCopiar({ texto, etiqueta = "Copiar link" }: { texto: string; etiqueta?: string }) {
  const [copiado, setCopiado] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(texto.startsWith("/") ? `${window.location.origin}${texto}` : texto);
          setCopiado(true);
          setTimeout(() => setCopiado(false), 1800);
        } catch {
          /* sin permiso de portapapeles */
        }
      }}
      className="inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-full border border-panel-line-strong bg-panel-card px-4 text-[13px] font-medium text-panel-ink transition hover:border-panel-faint"
    >
      <Icono n={copiado ? "check" : "copiar"} className="h-4 w-4" /> {copiado ? "Copiado" : etiqueta}
    </button>
  );
}
