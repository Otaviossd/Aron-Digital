"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useRef, useState, useTransition, type ReactNode } from "react";

// Navegación del panel con respuesta inmediata: cualquier chip, filtro o link interno marca al instante lo
// que se tocó y muestra una barra de carga arriba mientras llegan los datos nuevos. Así nunca parece trabado.

type Nav = { pendiente: boolean; destino: string | null; navegar: (href: string) => void };
const Ctx = createContext<Nav>({ pendiente: false, destino: null, navegar: () => {} });
export const useNavegar = () => useContext(Ctx);

export function ProveedorNavegacion({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [pendiente, empezar] = useTransition();
  const [destino, setDestino] = useState<string | null>(null);
  const navegar = useCallback(
    (href: string) => {
      setDestino(href);
      empezar(() => router.push(href, { scroll: false }));
    },
    [router],
  );
  return (
    <Ctx.Provider value={{ pendiente, destino, navegar }}>
      <BarraCarga activa={pendiente} />
      {children}
      <Avisos />
    </Ctx.Provider>
  );
}

// Barra fina arriba de todo. También la usan las acciones rápidas (guardar, aprobar, mover).
let avisarAccion: ((n: number) => void) | null = null;
export function accionEnCurso(delta: 1 | -1) {
  avisarAccion?.(delta);
}

// Aviso flotante abajo ("Pago registrado", "No se pudo mover…").
let mostrarAviso: ((t: { texto: string; error?: boolean }) => void) | null = null;
export function avisar(texto: string, error = false) {
  mostrarAviso?.({ texto, error });
}

function Avisos() {
  const [aviso, setAviso] = useState<{ texto: string; error?: boolean; n: number } | null>(null);
  useEffect(() => {
    let n = 0;
    let t: ReturnType<typeof setTimeout>;
    mostrarAviso = (a) => {
      n++;
      setAviso({ ...a, n });
      clearTimeout(t);
      t = setTimeout(() => setAviso(null), a.error ? 6000 : 2600);
    };
    return () => {
      mostrarAviso = null;
      clearTimeout(t);
    };
  }, []);
  if (!aviso) return null;
  return (
    <div role="status" className="pointer-events-none fixed inset-x-0 bottom-5 z-[90] flex justify-center px-4 print:hidden">
      <p
        key={aviso.n}
        className={`pointer-events-auto max-w-md rounded-xl px-4 py-3 text-[13px] font-medium shadow-[0_8px_30px_rgba(0,0,0,0.18)] ${aviso.error ? "bg-panel-accent text-white" : "bg-panel-ink text-white"}`}
      >
        {aviso.texto}
      </p>
    </div>
  );
}

function BarraCarga({ activa }: { activa: boolean }) {
  const [acciones, setAcciones] = useState(0);
  useEffect(() => {
    avisarAccion = (d) => setAcciones((n) => Math.max(0, n + d));
    return () => {
      avisarAccion = null;
    };
  }, []);
  const on = activa || acciones > 0;
  return (
    <div aria-hidden="true" className={`pointer-events-none fixed inset-x-0 top-0 z-[80] h-[3px] overflow-hidden transition-opacity duration-150 ${on ? "opacity-100" : "opacity-0"}`}>
      <div className="panel-barra h-full w-1/3 rounded-full bg-panel-accent" />
    </div>
  );
}

// Contenido de la página: mientras se cargan datos nuevos se atenúa apenas, para que se note que algo pasa.
export function ZonaContenido({ children }: { children: ReactNode }) {
  const { pendiente } = useNavegar();
  return <div className={`transition-opacity duration-150 ${pendiente ? "opacity-60" : ""}`} aria-busy={pendiente}>{children}</div>;
}

const conModificador = (e: React.MouseEvent) => e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0;

// Link interno del panel: responde al toque al instante (data-cargando=true en el link tocado).
export function LinkPanel({ href, className, children, title, "aria-label": ariaLabel }: { href: string; className?: string; children: ReactNode; title?: string; "aria-label"?: string }) {
  const { navegar, destino, pendiente } = useNavegar();
  const cargando = pendiente && destino === href;
  return (
    <Link
      href={href}
      scroll={false}
      title={title}
      aria-label={ariaLabel}
      data-cargando={cargando || undefined}
      onClick={(e) => {
        if (conModificador(e)) return;
        e.preventDefault();
        navegar(href);
      }}
      className={className}
    >
      {children}
    </Link>
  );
}

// Formulario de filtros: aplica solo al cambiar un desplegable y al escribir (con una pausa corta), sin recargar la página.
export function FormFiltros({ children, className }: { children: ReactNode; className?: string }) {
  const { navegar } = useNavegar();
  const pathname = usePathname();
  const form = useRef<HTMLFormElement>(null);
  const espera = useRef<ReturnType<typeof setTimeout> | null>(null);

  const aplicar = () => {
    if (!form.current) return;
    const qs = new URLSearchParams();
    for (const [k, v] of new FormData(form.current)) if (typeof v === "string" && v.trim()) qs.set(k, v.trim());
    const s = qs.toString();
    navegar(s ? `${pathname}?${s}` : pathname);
  };

  return (
    <form
      ref={form}
      className={className}
      onSubmit={(e) => {
        e.preventDefault();
        if (espera.current) clearTimeout(espera.current);
        aplicar();
      }}
      onChange={(e) => {
        const t = e.target as HTMLElement;
        if (espera.current) clearTimeout(espera.current);
        if (t.tagName === "SELECT") aplicar();
        else espera.current = setTimeout(aplicar, 450);
      }}
    >
      {children}
    </form>
  );
}

// El panel lateral se esconde apenas se toca "Cerrar", sin esperar al servidor.
export function OcultarAlCerrar({ cerrarHref, children }: { cerrarHref: string; children: ReactNode }) {
  const { destino, pendiente } = useNavegar();
  if (pendiente && destino === cerrarHref) return null;
  return <>{children}</>;
}
