import type { ReactNode } from "react";
import Link from "next/link";
import Icono, { type NombreIcono } from "./Icono";
import { FormFiltros, LinkPanel, OcultarAlCerrar } from "./Navegacion";

// Piezas del panel (/panel): tarjetas blancas sobre fondo gris claro, chips, filtros, tablas
// densas y botones con acento rojo. Paleta en app/globals.css (--panel-*).

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");

export function Tarjeta({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cx("rounded-2xl border border-panel-line bg-panel-card shadow-[0_1px_2px_rgba(16,16,20,0.04)]", className)}>{children}</div>;
}

// Cabecera de la tarjeta principal: ícono + título, subtítulo con el rol, y acciones a la derecha.
export function Encabezado({ icono, titulo, sub, rol, acciones }: { icono: NombreIcono; titulo: string; sub?: string; rol?: string; acciones?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-4 border-b border-panel-line px-5 py-5 sm:px-6">
      <div className="flex min-w-0 items-start gap-3">
        <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-panel-accent-soft text-panel-accent">
          <Icono n={icono} className="h-[19px] w-[19px]" />
        </span>
        <div className="min-w-0">
          <h1 className="text-[22px] font-semibold leading-tight tracking-tight text-panel-ink">{titulo}</h1>
          {(sub || rol) && (
            <p className="mt-1 flex flex-wrap items-center gap-x-1.5 text-[13px] text-panel-faint">
              {sub}
              {sub && rol && <span aria-hidden="true">·</span>}
              {rol && (
                <span className="inline-flex items-center gap-1 font-medium text-panel-accent">
                  <Icono n="admin" className="h-3.5 w-3.5" /> {rol}
                </span>
              )}
            </p>
          )}
        </div>
      </div>
      {acciones && <div className="flex flex-wrap items-center gap-2 print:hidden">{acciones}</div>}
    </div>
  );
}

const TONO_TEXTO = { neutro: "text-panel-ink", ok: "text-panel-ok", aviso: "text-panel-warn", rojo: "text-panel-accent", info: "text-panel-info" } as const;
const TONO_ICONO = {
  neutro: "bg-panel-surface text-panel-muted",
  ok: "bg-panel-ok-soft text-panel-ok",
  aviso: "bg-panel-warn-soft text-panel-warn",
  rojo: "bg-panel-accent-soft text-panel-accent",
  info: "bg-panel-info-soft text-panel-info",
} as const;
export type Tono = keyof typeof TONO_TEXTO;

export function Kpi({
  icono,
  etiqueta,
  valor,
  nota,
  tono = "neutro",
  href,
  progreso,
}: {
  icono?: NombreIcono;
  etiqueta: string;
  valor: ReactNode;
  nota?: ReactNode;
  tono?: Tono;
  href?: string;
  progreso?: number;
}) {
  const cuerpo = (
    <>
      <div className="flex items-start justify-between gap-3">
        <p className="text-[13px] font-medium text-panel-muted">{etiqueta}</p>
        {icono && (
          <span className={cx("flex h-8 w-8 shrink-0 items-center justify-center rounded-lg", TONO_ICONO[tono])}>
            <Icono n={icono} className="h-4 w-4" />
          </span>
        )}
      </div>
      <p className={cx("mt-2 text-[22px] font-semibold sm:text-[26px] leading-none tracking-tight tabular-nums", TONO_TEXTO[tono])}>{valor}</p>
      {progreso !== undefined && <Barra valor={progreso} tono={tono} className="mt-3" />}
      {nota && <p className="mt-2 text-xs text-panel-faint">{nota}</p>}
    </>
  );
  const clase = "block rounded-2xl border border-panel-line bg-panel-card p-4 shadow-[0_1px_2px_rgba(16,16,20,0.04)]";
  return href ? (
    <LinkPanel href={href} className={cx(clase, "transition hover:border-panel-line-strong hover:shadow-[0_2px_8px_rgba(16,16,20,0.06)] active:scale-[0.99] data-[cargando]:border-panel-accent")}>
      {cuerpo}
    </LinkPanel>
  ) : (
    <div className={clase}>{cuerpo}</div>
  );
}

export function Barra({ valor, tono = "rojo", className }: { valor: number; tono?: Tono; className?: string }) {
  const color = { neutro: "bg-panel-ink", ok: "bg-panel-ok", aviso: "bg-panel-warn", rojo: "bg-panel-accent", info: "bg-panel-info" }[tono];
  const pct = Math.max(0, Math.min(1, valor)) * 100;
  return (
    <div className={cx("h-1.5 w-full overflow-hidden rounded-full bg-panel-line", className)}>
      <div className={cx("h-full rounded-full", color)} style={{ width: `${pct}%` }} />
    </div>
  );
}

export type Chip = { href: string; label: string; activo?: boolean; icono?: NombreIcono; cuenta?: number | string; apagado?: boolean };

// Fila de chips (como las sucursales de la referencia): grupos, meses, filtros rápidos.
export function Chips({ items, className }: { items: Chip[]; className?: string }) {
  return (
    <div className={cx("flex flex-wrap items-center gap-1.5 print:hidden", className)}>
      {items.map((c) => (
        <LinkPanel
          key={c.href + c.label}
          href={c.href}
          className={cx(
            "inline-flex h-8 touch-manipulation select-none items-center gap-1.5 rounded-full border px-3 text-[12.5px] font-medium transition active:scale-95 data-[cargando]:border-panel-accent data-[cargando]:bg-panel-accent-soft data-[cargando]:text-panel-accent",
            c.activo
              ? "border-panel-accent bg-panel-accent text-white shadow-[0_1px_4px_rgba(229,56,59,0.35)]"
              : "border-panel-line-strong bg-panel-card text-panel-ink hover:border-panel-faint",
            c.apagado && !c.activo && "opacity-55",
          )}
        >
          {c.icono && <Icono n={c.icono} className="h-3.5 w-3.5" />}
          {c.label}
          {c.cuenta !== undefined && (
            <span className={cx("rounded-full px-1.5 text-[11px] tabular-nums", c.activo ? "bg-white/20" : "bg-panel-surface text-panel-muted")}>{c.cuenta}</span>
          )}
        </LinkPanel>
      ))}
    </div>
  );
}

// Bloque de filtros (form GET): los valores quedan en la URL, así se pueden compartir y exportar.
export function Filtros({ children, limpiarHref, hayFiltros, ocultos }: { children: ReactNode; limpiarHref: string; hayFiltros: boolean; ocultos?: Record<string, string | undefined> }) {
  return (
    <FormFiltros className="border-b border-panel-line px-5 py-5 sm:px-6 print:hidden">
      <p className="mb-3 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-panel-faint">
        <Icono n="filtro" className="h-3.5 w-3.5" /> Filtros
      </p>
      {ocultos && Object.entries(ocultos).map(([k, v]) => (v ? <input key={k} type="hidden" name={k} value={v} /> : null))}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{children}</div>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-panel-ink px-4 text-[13px] font-medium text-white transition hover:bg-black active:scale-95">
          <Icono n="filtro" className="h-3.5 w-3.5" /> Aplicar filtros
        </button>
        {hayFiltros && (
          <LinkPanel href={limpiarHref} className="inline-flex h-9 items-center rounded-lg px-3 text-[13px] font-medium text-panel-muted transition hover:bg-panel-surface hover:text-panel-ink">
            Limpiar
          </LinkPanel>
        )}
        <span className="text-[11.5px] text-panel-faint">Se aplican solos al elegir.</span>
      </div>
    </FormFiltros>
  );
}

export const claseCampo =
  "h-10 w-full rounded-lg border border-panel-line-strong bg-panel-card px-3 text-[13.5px] text-panel-ink outline-none transition placeholder:text-panel-faint focus:border-panel-accent focus:ring-4 focus:ring-panel-accent/10";

export function Campo({ etiqueta, children, className, ayuda }: { etiqueta: string; children: ReactNode; className?: string; ayuda?: string }) {
  return (
    <label className={cx("block", className)}>
      <span className="mb-1.5 block text-[12px] font-semibold text-panel-ink">{etiqueta}</span>
      {children}
      {ayuda && <span className="mt-1 block text-[11.5px] text-panel-faint">{ayuda}</span>}
    </label>
  );
}

export function CampoBuscar({ nombre = "q", valor, placeholder }: { nombre?: string; valor?: string; placeholder: string }) {
  return (
    <div className="relative">
      <Icono n="buscar" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-panel-faint" />
      <input name={nombre} defaultValue={valor} placeholder={placeholder} className={cx(claseCampo, "pl-9")} />
    </div>
  );
}

export type Cabecera = string | { t: string; derecha?: boolean };

// Tabla densa con título de sección en mayúsculas (como "LENTES VISIÓN SIMPLE" de la referencia).
export function TablaPanel({ titulo, cuenta, cabeceras, children, vacio, pie }: { titulo?: string; cuenta?: number; cabeceras: Cabecera[]; children: ReactNode; vacio?: ReactNode; pie?: ReactNode }) {
  return (
    <div className="px-2 pb-2 pt-4 sm:px-3">
      {titulo && (
        <p className="mb-2 px-3 text-[12px] font-semibold uppercase tracking-wider text-panel-ink">
          {titulo}
          {cuenta !== undefined && <span className="ml-1.5 font-medium text-panel-faint">({cuenta})</span>}
        </p>
      )}
      {vacio ? (
        <div className="px-3 pb-4">{vacio}</div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-[13px]">
            <thead>
              <tr className="border-b border-panel-line">
                {cabeceras.map((c) => {
                  const t = typeof c === "string" ? c : c.t;
                  const der = typeof c !== "string" && c.derecha;
                  return (
                    <th key={t} className={cx("whitespace-nowrap px-3 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-panel-faint", der && "text-right")}>
                      {t}
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody className="divide-y divide-panel-line text-panel-ink [&>tr:hover]:bg-panel-surface/70">{children}</tbody>
          </table>
        </div>
      )}
      {pie && <div className="px-3 pt-3 text-xs text-panel-faint">{pie}</div>}
    </div>
  );
}

export const td = "px-3 py-3 align-middle";

const TONO_ESTADO = {
  ok: "bg-panel-ok-soft text-panel-ok",
  aviso: "bg-panel-warn-soft text-panel-warn",
  rojo: "bg-panel-accent-soft text-panel-accent",
  info: "bg-panel-info-soft text-panel-info",
  neutro: "bg-panel-surface text-panel-muted ring-1 ring-inset ring-panel-line",
} as const;

export function Estado({ tono = "neutro", children }: { tono?: keyof typeof TONO_ESTADO; children: ReactNode }) {
  return <span className={cx("inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-[11.5px] font-medium", TONO_ESTADO[tono])}>{children}</span>;
}

const BTN = "inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-4 text-[13px] font-medium transition disabled:opacity-40";
export const clasePrimario = cx(BTN, "bg-panel-accent text-white shadow-[0_2px_8px_rgba(229,56,59,0.3)] hover:bg-panel-accent-hover");
export const claseContorno = cx(BTN, "border border-panel-line-strong bg-panel-card text-panel-ink hover:border-panel-faint");
// Botón chico de acción en fila de tabla ("Editar" con borde rojo de la referencia).
export const claseAccion = "inline-flex h-9 touch-manipulation select-none items-center gap-1 whitespace-nowrap active:scale-95 sm:h-7 rounded-full border border-panel-accent/35 px-2.5 text-[12px] font-medium text-panel-accent transition hover:bg-panel-accent-soft";
export const claseAccionGris = "inline-flex h-9 touch-manipulation select-none items-center gap-1 whitespace-nowrap active:scale-95 sm:h-7 rounded-full border border-panel-line-strong px-2.5 text-[12px] font-medium text-panel-muted transition hover:border-panel-faint hover:text-panel-ink";
export const claseAccionOk = "inline-flex h-9 touch-manipulation select-none items-center gap-1 whitespace-nowrap active:scale-95 sm:h-7 rounded-full border border-panel-ok/35 px-2.5 text-[12px] font-medium text-panel-ok transition hover:bg-panel-ok-soft";

export function LinkBoton({ href, icono, children, tipo = "contorno", externo }: { href: string; icono?: NombreIcono; children: ReactNode; tipo?: "primario" | "contorno"; externo?: boolean }) {
  const clase = tipo === "primario" ? clasePrimario : claseContorno;
  const contenido = (
    <>
      {icono && <Icono n={icono} className="h-4 w-4" />}
      {children}
    </>
  );
  return externo ? (
    <a href={href} target="_blank" rel="noreferrer" className={clase}>
      {contenido}
    </a>
  ) : (
    <LinkPanel href={href} className={clase}>
      {contenido}
    </LinkPanel>
  );
}

export function Vacio({ children, icono = "alerta" }: { children: ReactNode; icono?: NombreIcono }) {
  return (
    <div className="flex items-start gap-3 rounded-xl border border-dashed border-panel-line-strong bg-panel-surface/60 p-5 text-[13px] leading-relaxed text-panel-muted">
      <Icono n={icono} className="mt-0.5 h-4 w-4 text-panel-faint" />
      <div>{children}</div>
    </div>
  );
}

export function AvisoSql() {
  return (
    <Vacio>
      Falta preparar la base de datos: corré <strong className="font-semibold text-panel-ink">supabase/panel.sql</strong> en el SQL Editor de Supabase y
      recargá esta página. Se puede correr las veces que haga falta.
    </Vacio>
  );
}

export function TituloBloque({ children, derecha }: { children: ReactNode; derecha?: ReactNode }) {
  return (
    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
      <h2 className="text-[15px] font-semibold tracking-tight text-panel-ink">{children}</h2>
      {derecha}
    </div>
  );
}

export function LinkVer({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="inline-flex items-center gap-1 text-[13px] font-medium text-panel-accent underline-offset-4 hover:underline print:hidden">
      {children} <Icono n="derecha" className="h-3.5 w-3.5" />
    </Link>
  );
}

// Panel lateral (crear / editar). Se abre por la URL (?nuevo=1, ?editar=id) y se cierra con un link,
// así funciona sin JavaScript y el botón "atrás" del navegador también lo cierra.
export function Cajon({ titulo, sub, cerrarHref, children, error }: { titulo: string; sub?: string; cerrarHref: string; children: ReactNode; error?: string }) {
  return (
    <OcultarAlCerrar cerrarHref={cerrarHref}>
    <div className="fixed inset-0 z-[60] print:hidden" role="dialog" aria-modal="true" aria-label={titulo}>
      <LinkPanel href={cerrarHref} aria-label="Cerrar" className="absolute inset-0 bg-black/35 backdrop-blur-[1px]">
        <span className="sr-only">Cerrar</span>
      </LinkPanel>
      <div className="absolute inset-y-0 right-0 flex w-full max-w-[480px] flex-col bg-panel-card shadow-2xl">
        <div className="flex items-start justify-between gap-4 border-b border-panel-line px-6 py-5">
          <div>
            <h2 className="text-lg font-semibold tracking-tight text-panel-ink">{titulo}</h2>
            {sub && <p className="mt-1 text-[13px] text-panel-faint">{sub}</p>}
          </div>
          <LinkPanel href={cerrarHref} aria-label="Cerrar" className="flex h-8 w-8 items-center justify-center rounded-full text-panel-muted transition hover:bg-panel-surface hover:text-panel-ink">
            <Icono n="cerrar" className="h-4 w-4" />
          </LinkPanel>
        </div>
        <div className="flex-1 overflow-y-auto px-6 py-5">
          {error && (
            <p className="mb-4 flex items-start gap-2 rounded-lg bg-panel-accent-soft px-3 py-2.5 text-[13px] text-panel-accent">
              <Icono n="alerta" className="mt-0.5 h-4 w-4" /> {error}
            </p>
          )}
          {children}
        </div>
      </div>
    </div>
    </OcultarAlCerrar>
  );
}

// Aviso arriba de la página después de guardar (?ok=...).
export function AvisoOk({ texto }: { texto?: string }) {
  if (!texto) return null;
  return (
    <p className="mb-4 flex items-center gap-2 rounded-xl border border-panel-ok/20 bg-panel-ok-soft px-4 py-3 text-[13px] font-medium text-panel-ok print:hidden">
      <Icono n="check" className="h-4 w-4" /> {texto}
    </p>
  );
}
