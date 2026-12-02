"use client";

import { useEffect, useState } from "react";
import PagoTransferencia from "@/components/PagoTransferencia";
import { PRECOS } from "@/lib/config";

// Los datos los dejó la persona en el paso anterior (se guardan en el navegador, no en la URL).
export default function PaginaPagoTransferencia() {
  const [d, setD] = useState<{ nombre: string; email: string; telefono: string } | null | undefined>(undefined);
  useEffect(() => {
    try {
      const g = JSON.parse(window.localStorage.getItem("lno_oferta_datos") ?? "null");
      setD(g && typeof g.email === "string" ? { nombre: g.nombre ?? "", email: g.email, telefono: g.telefono ?? "" } : null);
    } catch {
      setD(null);
    }
  }, []);
  if (d === undefined) return <div className="h-64" />;
  return (
    <div className="cristal rounded-3xl p-6 sm:p-8">
      <h1 className="mb-1 text-2xl font-semibold tracking-tight">Pagar por transferencia</h1>
      <p className="mb-6 text-sm text-muted">Acceso vitalicio · Lanzamiento · US${PRECOS.promo.valor}</p>
      {d ? (
        <PagoTransferencia plan="promo" nombre={d.nombre} email={d.email} telefono={d.telefono} onVolver={() => (window.location.href = "/ventas-completa#comprar")} />
      ) : (
        <p className="text-sm text-muted">
          Primero dejá tus datos en <a className="underline" href="/ventas-completa#comprar">la página de la oferta</a>.
        </p>
      )}
    </div>
  );
}
