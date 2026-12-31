"use client";

import { useEffect, useRef, useState } from "react";
import { LinkPanel, useNavegar } from "./Navegacion";
import { usePathname } from "next/navigation";
import Icono, { type NombreIcono } from "./Icono";

type Item = { href: string; label: string; icono: NombreIcono; soloAdmin?: boolean; externo?: boolean };
type Grupo = { id: string; label: string; icono: NombreIcono; href?: string; hijos?: Item[] };

export const NAV: Grupo[] = [
  { id: "inicio", label: "Visión general", icono: "inicio", href: "/panel" },
  {
    id: "academia",
    label: "Academia presencial",
    icono: "alumnos",
    hijos: [
      { href: "/panel/academia", label: "Alumnos", icono: "alumnos" },
      { href: "/panel/academia/grupos", label: "Grupos", icono: "grupos" },
      { href: "/panel/inscripciones", label: "Inscripciones web", icono: "captacion" },
      { href: "/panel/academia/financiero", label: "Cobros y finanzas", icono: "financiero" },
    ],
  },
  {
    id: "captacion",
    label: "Captación",
    icono: "captacion",
    hijos: [
      { href: "/panel/captacion", label: "Clase gratis 20/12", icono: "calendario" },
      { href: "/panel/captacion/sorteo", label: "Sorteo", icono: "captacion" },
      { href: "/panel/pagos", label: "Pagos por transferencia", icono: "financiero" },
    ],
  },
  {
    id: "online",
    label: "Curso online",
    icono: "online",
    hijos: [
      { href: "/panel/curso-online", label: "Resumen y ventas", icono: "tendencia" },
      { href: "/admin", label: "Admin del curso", icono: "externo", soloAdmin: true, externo: true },
    ],
  },
  { id: "cuenta", label: "Mi acceso", icono: "admin", href: "/panel/cuenta" },
];

export default function PanelSidebar({ email, rolEtiqueta, esAdminCompleto }: { email: string; rolEtiqueta: string; esAdminCompleto: boolean }) {
  const pathnameReal = usePathname();
  const { destino, pendiente } = useNavegar();
  // Al tocar una sección se marca al instante, aunque los datos todavía estén llegando.
  const pathname = pendiente && destino ? destino.split("?")[0] : pathnameReal;
  const casilla = useRef<HTMLInputElement>(null);
  const buscador = useRef<HTMLInputElement>(null);
  const [cerrados, setCerrados] = useState<Record<string, boolean>>({});

  const cerrarMenu = () => {
    if (casilla.current) casilla.current.checked = false;
  };
  useEffect(cerrarMenu, [pathname]);
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (e.key === "Escape") cerrarMenu();
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (window.innerWidth < 1024 && casilla.current) casilla.current.checked = true;
        buscador.current?.focus();
      }
    };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, []);

  const inicial = (email[0] ?? "?").toUpperCase();

  const contenido = (
    <div className="flex h-full flex-col bg-panel-side text-panel-side-ink">
      <div className="flex items-center gap-3 px-5 pb-5 pt-6">
        <span className="flex h-10 w-10 shrink-0 flex-col items-center justify-center rounded-xl bg-white text-black">
          <span className="text-[13px] font-black leading-none tracking-[-0.06em]">LNO</span>
          <span className="mt-[2px] text-[7.5px] font-bold leading-none tracking-tight">panel</span>
        </span>
        <div className="min-w-0">
          <p className="truncate text-[14px] font-semibold tracking-tight">La Nueva Ola</p>
          <p className="truncate text-[12px] text-panel-side-muted">Academy · Panel</p>
        </div>
      </div>

      <form action="/panel/buscar" className="px-4 pb-4">
        <label className="relative block">
          <span className="sr-only">Buscar</span>
          <Icono n="buscar" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-panel-side-muted" />
          <input
            ref={buscador}
            name="q"
            placeholder="Buscar persona..."
            className="h-10 w-full rounded-xl border border-panel-side-line bg-panel-side-2 pl-9 pr-12 text-[13px] text-panel-side-ink outline-none transition placeholder:text-panel-side-muted focus:border-white/25"
          />
          <kbd className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md border border-panel-side-line bg-panel-side px-1.5 py-0.5 font-sans text-[10.5px] text-panel-side-muted">
            ⌘K
          </kbd>
        </label>
      </form>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 pb-4" aria-label="Secciones del panel">
        {NAV.map((g) => {
          if (g.href) {
            const activo = pathname === g.href;
            return (
              <LinkPanel
                key={g.id}
                href={g.href}
                className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13.5px] font-medium transition ${
                  activo ? "bg-white/10 text-white" : "text-panel-side-ink/85 hover:bg-white/5 hover:text-white"
                }`}
              >
                <Icono n={g.icono} /> {g.label}
              </LinkPanel>
            );
          }
          const hijos = (g.hijos ?? []).filter((h) => !h.soloAdmin || esAdminCompleto);
          const abierto = !cerrados[g.id];
          const contieneActivo = hijos.some((h) => h.href === pathname);
          return (
            <div key={g.id}>
              <button
                type="button"
                onClick={() => setCerrados((c) => ({ ...c, [g.id]: abierto }))}
                aria-expanded={abierto}
                className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-[13.5px] font-medium transition hover:bg-white/5 ${
                  contieneActivo ? "text-white" : "text-panel-side-ink/85"
                }`}
              >
                <Icono n={g.icono} />
                <span className="flex-1">{g.label}</span>
                <Icono n="abajo" className={`h-4 w-4 text-panel-side-muted transition-transform ${abierto ? "" : "-rotate-90"}`} />
              </button>
              {abierto && (
                <div className="relative ml-[21px] mt-0.5 space-y-0.5 border-l border-panel-side-line pl-3">
                  {hijos.map((h) => {
                    const activo = pathname === h.href;
                    const clase = `relative flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] transition before:absolute before:-left-3 before:top-1/2 before:h-px before:w-2.5 before:bg-panel-side-line ${
                      activo ? "bg-white/10 font-medium text-white" : "text-panel-side-muted hover:bg-white/5 hover:text-white"
                    }`;
                    return h.externo ? (
                      <a key={h.href} href={h.href} className={clase}>
                        <Icono n={h.icono} className="h-4 w-4" /> {h.label}
                      </a>
                    ) : (
                      <LinkPanel key={h.href} href={h.href} className={clase}>
                        <Icono n={h.icono} className="h-4 w-4" /> {h.label}
                        {activo && <span className="ml-auto h-1.5 w-1.5 rounded-full bg-panel-accent" aria-hidden="true" />}
                      </LinkPanel>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </nav>

      <div className="flex items-center gap-3 border-t border-panel-side-line px-4 py-4">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-panel-accent text-[13px] font-semibold text-white">{inicial}</span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[12.5px] font-medium">{email}</p>
          <p className="truncate text-[11.5px] text-panel-side-muted">{rolEtiqueta}</p>
        </div>
        <form action="/auth/sair" method="post">
          <button aria-label="Cerrar sesión" title="Cerrar sesión" className="flex h-8 w-8 items-center justify-center rounded-lg text-panel-side-muted transition hover:bg-white/5 hover:text-white">
            <Icono n="salir" className="h-4 w-4" />
          </button>
        </form>
      </div>
    </div>
  );

  return (
    <>
      <input ref={casilla} id="menu-panel" type="checkbox" className="peer sr-only" tabIndex={-1} aria-hidden="true" />
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[264px] lg:block print:!hidden">{contenido}</aside>
      <label htmlFor="menu-panel" aria-label="Cerrar menú" className="fixed inset-0 z-40 hidden bg-black/40 peer-checked:block lg:!hidden" />
      <aside className="invisible fixed inset-y-0 left-0 z-50 w-[280px] max-w-[86vw] -translate-x-full shadow-2xl transition-[transform,visibility] duration-200 peer-checked:visible peer-checked:translate-x-0 lg:hidden print:!hidden">
        {contenido}
      </aside>
    </>
  );
}
