"use client";

import { useEffect, useState } from "react";

// Cuenta regresiva hasta el inicio de la clase (misma fecha real para todos). Antes de montar muestra
// guiones, para que servidor y navegador rendericen lo mismo.
export default function CuentaEvento({ fin }: { fin: string }) {
  const [ahora, setAhora] = useState<number | null>(null);

  useEffect(() => {
    const inicio = setTimeout(() => setAhora(Date.now()), 0);
    const t = setInterval(() => setAhora(Date.now()), 1000);
    return () => {
      clearTimeout(inicio);
      clearInterval(t);
    };
  }, []);

  const objetivo = new Date(fin).getTime();
  const falta = ahora === null || Number.isNaN(objetivo) ? null : Math.max(0, Math.floor((objetivo - ahora) / 1000));
  const dos = (n: number) => String(n).padStart(2, "0");
  const partes: [string, string][] = [
    [falta === null ? "--" : String(Math.floor(falta / 86400)), "días"],
    [falta === null ? "--" : dos(Math.floor((falta % 86400) / 3600)), "horas"],
    [falta === null ? "--" : dos(Math.floor((falta % 3600) / 60)), "min"],
    [falta === null ? "--" : dos(falta % 60), "seg"],
  ];

  return (
    <div className="flex items-center gap-3 sm:gap-6" role="timer" aria-label="Cuenta regresiva para la clase">
      {partes.map(([n, t]) => (
        <div key={t} className="flex items-baseline gap-1 tabular-nums">
          <span className="text-xl font-semibold leading-none sm:text-3xl">{n}</span>
          <span className="text-[10px] text-white/65 sm:text-xs">{t}</span>
        </div>
      ))}
    </div>
  );
}
