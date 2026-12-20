"use client";

import { useFormStatus } from "react-dom";

// Botón de formulario que se bloquea mientras se guarda, para que un toque repetido no cree el registro dos veces.
export default function BotonEnviar({ className = "", pendiente = "Guardando…", children }: { className?: string; pendiente?: string; children: React.ReactNode }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} aria-busy={pending} className={`${className} disabled:cursor-wait disabled:opacity-60`}>
      {pending ? pendiente : children}
    </button>
  );
}
