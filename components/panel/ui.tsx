import type { ReactNode } from "react";

// Mismos componentes que components/admin/ui.tsx, pero con la paleta clara del /panel
// (--panel-*, ver app/globals.css) en vez de la paleta oscura del resto del sitio.

export function Titulo({ titulo, sub, derecha }: { titulo: string; sub?: string; derecha?: ReactNode }) {
  return (
    <header className="mb-10 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-3xl font-semibold tracking-tight text-panel-ink">{titulo}</h1>
        {sub && <p className="mt-2 max-w-xl text-sm leading-relaxed text-panel-muted">{sub}</p>}
      </div>
      {derecha}
    </header>
  );
}

export function Seccion({ titulo, sub, derecha, children }: { titulo: string; sub?: string; derecha?: ReactNode; children: ReactNode }) {
  return (
    <section className="mb-12">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold tracking-tight text-panel-ink">{titulo}</h2>
          {sub && <p className="mt-1 text-sm text-panel-faint">{sub}</p>}
        </div>
        {derecha}
      </div>
      {children}
    </section>
  );
}

export function Dato({ valor, etiqueta, nota, tono = "neutro" }: { valor: string | number; etiqueta: string; nota?: string; tono?: "neutro" | "ok" | "aviso" }) {
  const color = { neutro: "text-panel-ink", ok: "text-panel-accent", aviso: "text-panel-warn" }[tono];
  return (
    <div className="rounded-2xl border border-panel-line bg-panel-surface p-5">
      <p className={`text-3xl font-semibold tracking-tight tabular-nums ${color}`}>{valor}</p>
      <p className="mt-1.5 text-sm text-panel-muted">{etiqueta}</p>
      {nota && <p className="mt-1 text-xs text-panel-faint">{nota}</p>}
    </div>
  );
}

export function Pildora({ tono = "neutro", children }: { tono?: "ok" | "aviso" | "neutro" | "error"; children: ReactNode }) {
  const clase = {
    ok: "bg-panel-accent-soft text-panel-accent",
    aviso: "bg-panel-warn-soft text-panel-warn",
    error: "bg-red-600/10 text-red-700",
    neutro: "bg-panel-line text-panel-muted",
  }[tono];
  return <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium ${clase}`}>{children}</span>;
}

export function Tabla({ cabeceras, children }: { cabeceras: string[]; children: ReactNode }) {
  return (
    <div className="overflow-x-auto rounded-2xl border border-panel-line bg-panel-bg">
      <table className="w-full text-left text-sm">
        <thead className="border-b border-panel-line text-xs text-panel-faint">
          <tr>
            {cabeceras.map((c) => (
              <th key={c} className="px-4 py-3 font-medium">
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-panel-line text-panel-ink">{children}</tbody>
      </table>
    </div>
  );
}

export function Vacio({ children }: { children: ReactNode }) {
  return <p className="rounded-2xl border border-dashed border-panel-line-strong p-6 text-sm text-panel-faint">{children}</p>;
}

export function BotonPrimario({ children, ...props }: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      {...props}
      className={`inline-flex items-center justify-center rounded-full bg-panel-ink px-4 py-2 text-sm font-medium text-white transition hover:opacity-85 disabled:opacity-40 ${props.className ?? ""}`}
    >
      {children}
    </button>
  );
}

export function BotonSecundario({ children, ...props }: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      {...props}
      className={`inline-flex items-center justify-center rounded-full border border-panel-line-strong px-4 py-2 text-sm font-medium text-panel-ink transition hover:bg-panel-surface disabled:opacity-40 ${props.className ?? ""}`}
    >
      {children}
    </button>
  );
}
