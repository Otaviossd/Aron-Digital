"use client";

import { LinkPanel } from "./Navegacion";
import { usePathname } from "next/navigation";
import Icono from "./Icono";
import { FechaHora } from "./Cliente";
import { NAV } from "./PanelSidebar";

function titulos(pathname: string): [string, string] {
  if (pathname === "/panel") return ["Panel", "Visión general"];
  if (pathname === "/panel/buscar") return ["Panel", "Búsqueda"];
  for (const g of NAV) for (const h of g.hijos ?? []) if (h.href === pathname) return [g.label, h.label];
  return ["Panel", ""];
}

// Barra de arriba: dónde estás, avisos (cobros atrasados / inscritos que no entraron al grupo),
// fecha y hora de Paraguay.
export default function PanelTopbar({ atrasados, sinGrupo }: { atrasados: number; sinGrupo: number }) {
  const [seccion, titulo] = titulos(usePathname());
  return (
    <header className="sticky top-0 z-20 border-b border-panel-line bg-panel-bg/85 backdrop-blur print:hidden">
      <div className="flex h-16 items-center gap-3 px-4 sm:px-6 lg:px-8">
        <label htmlFor="menu-panel" role="button" aria-label="Abrir menú" className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-panel-line-strong bg-panel-card lg:hidden">
          <Icono n="menu" className="h-[18px] w-[18px]" />
        </label>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[12px] text-panel-faint">{seccion}</p>
          <p className="truncate text-[15px] font-semibold tracking-tight text-panel-ink">{titulo}</p>
        </div>
        <div className="flex items-center gap-2">
          <Aviso href="/panel/captacion?filtro=faltan" icono="mensaje" cuenta={sinGrupo} etiqueta="inscritos que todavía no entraron al grupo" />
          <Aviso href="/panel/academia/financiero?estado=atrasado" icono="campana" cuenta={atrasados} etiqueta="cobros atrasados" />
          <FechaHora />
        </div>
      </div>
    </header>
  );
}

function Aviso({ href, icono, cuenta, etiqueta }: { href: string; icono: "campana" | "mensaje"; cuenta: number; etiqueta: string }) {
  return (
    <LinkPanel
      href={href}
      title={`${cuenta} ${etiqueta}`}
      aria-label={`${cuenta} ${etiqueta}`}
      className="relative flex h-9 w-9 items-center justify-center rounded-full border border-panel-line-strong bg-panel-card text-panel-muted transition hover:text-panel-ink"
    >
      <Icono n={icono} className="h-[17px] w-[17px]" />
      {cuenta > 0 && (
        <span className="absolute -right-1 -top-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-panel-accent px-1 text-[10px] font-semibold text-white ring-2 ring-panel-bg">
          {cuenta > 99 ? "99+" : cuenta}
        </span>
      )}
    </LinkPanel>
  );
}
