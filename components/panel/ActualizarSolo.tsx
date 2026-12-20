"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

// Vuelve a leer los datos cada pocos segundos (solo con la pestaña visible), para no tener que recargar a mano.
export default function ActualizarSolo({ cadaSegundos = 8 }: { cadaSegundos?: number }) {
  const router = useRouter();
  useEffect(() => {
    const t = setInterval(() => {
      if (document.visibilityState === "visible") router.refresh();
    }, cadaSegundos * 1000);
    const f = () => document.visibilityState === "visible" && router.refresh();
    document.addEventListener("visibilitychange", f);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", f);
    };
  }, [router, cadaSegundos]);
  return null;
}
