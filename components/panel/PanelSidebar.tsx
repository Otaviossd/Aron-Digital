"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const iconos: Record<string, string> = {
  resumen: "M4 13h6V4H4v9zm0 7h6v-5H4v5zm10 0h6v-9h-6v9zm0-16v5h6V4h-6z",
  academia: "M12 2l8 4v6c0 5-3.5 8.5-8 10-4.5-1.5-8-5-8-10V6l8-4z",
  financeiro: "M12 2v20M8 6h6.5a2.5 2.5 0 1 1 0 5H9.5a2.5 2.5 0 1 0 0 5H16",
  curso: "M4 5h16v14H4V5zm0 5h16M9 5v14",
  eventos: "M8 2v4M16 2v4M3 9h18M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z",
  admin: "M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1",
  salir: "M10 3H5a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h5M16 17l5-5-5-5M21 12H9",
};

const grupos: { titulo: string; items: { href: string; label: string; icono: string }[] }[] = [
  { titulo: "", items: [{ href: "/panel", label: "Resumen", icono: "resumen" }] },
  {
    titulo: "Academia presencial",
    items: [
      { href: "/panel/academia", label: "Alumnos y turmas", icono: "academia" },
      { href: "/panel/academia/financeiro", label: "Financiero", icono: "financeiro" },
    ],
  },
  { titulo: "Curso digital", items: [{ href: "/panel/curso-digital", label: "Resumen y accesos", icono: "curso" }] },
  { titulo: "Clase gratis", items: [{ href: "/panel/eventos", label: "Inscritos y embudo", icono: "eventos" }] },
];

function Icono({ d }: { d: string }) {
  return (
    <svg viewBox="0 0 24 24" className="h-[17px] w-[17px] shrink-0" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}

export default function PanelSidebar({ brand, email, esAdminCompleto }: { brand: string; email: string; esAdminCompleto: boolean }) {
  const pathname = usePathname();
  const casilla = useRef<HTMLInputElement>(null);
  const cerrar = () => {
    if (casilla.current) casilla.current.checked = false;
  };
  useEffect(cerrar, [pathname]);
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => e.key === "Escape" && cerrar();
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, []);
  // Match exacto: con rutas hermanas que comparten prefijo (/panel/academia y
  // /panel/academia/financeiro) un startsWith marcaría las dos como activas a la vez.
  const activo = (href: string) => pathname === href;

  const contenido = (
    <div className="flex h-full flex-col">
      <div className="px-6 pb-6 pt-7">
        <p className="text-sm font-semibold tracking-tight text-panel-ink">{brand}</p>
        <p className="mt-1 text-xs text-panel-accent">Panel de la Academia</p>
        <p className="mt-6 truncate text-xs text-panel-faint">{email}</p>
      </div>

      <nav className="flex-1 space-y-3 overflow-y-auto px-3">
        {grupos.map((g) => (
          <div key={g.titulo || "raiz"}>
            {g.titulo && <p className="px-3 pb-1 text-[11px] font-medium uppercase tracking-wide text-panel-faint">{g.titulo}</p>}
            <div className="space-y-0.5">
              {g.items.map((it) => (
                <Link
                  key={it.href}
                  href={it.href}
                  onClick={() => cerrar()}
                  className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition ${
                    activo(it.href) ? "bg-panel-surface font-medium text-panel-ink" : "text-panel-muted hover:bg-panel-surface hover:text-panel-ink"
                  }`}
                >
                  <Icono d={iconos[it.icono]} /> {it.label}
                </Link>
              ))}
            </div>
          </div>
        ))}
        {esAdminCompleto && (
          <>
            <div className="my-3 h-px bg-panel-line" />
            <Link href="/admin" className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-panel-muted transition hover:bg-panel-surface hover:text-panel-ink">
              <Icono d={iconos.admin} /> Admin completo (curso digital)
            </Link>
          </>
        )}
      </nav>

      <form action="/auth/sair" method="post" className="border-t border-panel-line p-3">
        <button className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-panel-faint transition hover:bg-panel-surface hover:text-panel-ink">
          <Icono d={iconos.salir} /> Cerrar sesión
        </button>
      </form>
    </div>
  );

  return (
    <>
      <input ref={casilla} id="menu-movil-panel" type="checkbox" className="peer sr-only" tabIndex={-1} aria-hidden="true" />
      <label
        htmlFor="menu-movil-panel"
        role="button"
        aria-label="Abrir menú"
        className="fixed left-3 top-2.5 z-30 flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-panel-line-strong bg-panel-bg/90 backdrop-blur lg:hidden"
      >
        <svg viewBox="0 0 24 24" className="h-5 w-5 text-panel-ink" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
          <path d="M4 7h16M4 12h16M4 17h16" />
        </svg>
      </label>
      <aside className="fixed inset-y-0 left-0 hidden w-60 border-r border-panel-line bg-panel-bg lg:block">{contenido}</aside>
      <label htmlFor="menu-movil-panel" aria-label="Cerrar menú" className="fixed inset-0 z-40 hidden bg-black/40 peer-checked:block lg:!hidden" />
      <aside className="invisible fixed inset-y-0 left-0 z-50 w-[17rem] max-w-[85vw] -translate-x-full border-r border-panel-line bg-panel-bg shadow-2xl transition-[transform,visibility] duration-200 peer-checked:visible peer-checked:translate-x-0 lg:hidden">
        {contenido}
      </aside>
    </>
  );
}
