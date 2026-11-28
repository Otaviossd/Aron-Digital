import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { Dato, Pildora, Seccion, Tabla, Titulo, Vacio } from "@/components/panel/ui";
import { desmarcarPago, generarCobrosDelMes, marcarPago } from "../actions";

export const metadata = { title: "Financiero — Academia presencial" };

type Totales = { facturado_total: number; cobrado_total: number; pendiente_total: number; atrasado_total: number };
type PorMes = { periodo: string; facturado: number; cobrado: number; pendiente: number; atrasados: number };
type PorTurma = { turma_id: string; turma_nome: string | null; cobrado_total: number; pendiente_total: number; atrasados: number };
type PorMetodo = { metodo: string; total: number; cantidad: number };
type Financiero = { totales: Totales; por_mes: PorMes[]; por_turma: PorTurma[]; por_metodo: PorMetodo[] };

type Cobro = {
  id: string;
  periodo: string;
  valor: number;
  vence_at: string;
  pagado_at: string | null;
  pago_metodo: string | null;
  alumno_id: string;
  alumno_nome: string;
  alumno_phone: string | null;
  turma_id: string | null;
  turma_nome: string | null;
};
type Turma = { id: string; nome: string; activo: boolean };

const fmtGs = (n: number) => `Gs. ${Math.round(n).toLocaleString("es-PY")}`;
const fmtFecha = (f: string) => new Date(`${f}T00:00:00`).toLocaleDateString("es-PY");
const fmtPeriodo = (p: string) => {
  const [y, m] = p.split("-");
  return new Date(Number(y), Number(m) - 1, 1).toLocaleDateString("es-PY", { month: "long", year: "numeric" });
};

type Params = { turma?: string; periodo?: string; status?: string };

function urlCon(base: Params, cambios: Partial<Params>) {
  const sp = new URLSearchParams();
  const final = { ...base, ...cambios };
  if (final.turma) sp.set("turma", final.turma);
  if (final.periodo) sp.set("periodo", final.periodo);
  if (final.status) sp.set("status", final.status);
  const qs = sp.toString();
  return `/panel/academia/financeiro${qs ? `?${qs}` : ""}`;
}

export default function FinanceiroPage(props: PageProps<"/panel/academia/financeiro">) {
  return (
    <Suspense fallback={<div className="h-96" />}>
      <Contenido searchParams={props.searchParams} />
    </Suspense>
  );
}

async function Contenido({ searchParams }: { searchParams: Promise<Params> }) {
  const sp = await searchParams;
  const turmaId = sp.turma || undefined;
  const periodo = sp.periodo || undefined;
  const status = sp.status || undefined;

  const supabase = await createClient();
  const [{ data: finData }, { data: cobrosData }, { data: turmasData }] = await Promise.all([
    supabase.rpc("admin_academia_financeiro", turmaId ? { p_turma_id: turmaId } : {}),
    supabase.rpc("admin_academia_cobros", {
      p_periodo: periodo ?? null,
      p_turma_id: turmaId ?? null,
      p_status: status ?? null,
    }),
    supabase.rpc("admin_academia_turmas"),
  ]);
  const fin = (finData ?? null) as Financiero | null;
  const cobros = (cobrosData ?? []) as Cobro[];
  const turmas = (turmasData ?? []) as Turma[];

  if (!fin) {
    return (
      <>
        <Titulo titulo="Financiero" sub="Cobros, facturación y pendientes de la academia presencial." />
        <Vacio>
          Todavía no está lista esta parte: corré supabase/academia-presencial.sql, supabase/academia-turmas.sql y
          supabase/academia-financeiro.sql en el SQL Editor de Supabase (una sola vez cada uno) y recargá esta página.
        </Vacio>
      </>
    );
  }

  const turmaActual = turmaId ? turmas.find((t) => t.id === turmaId) : null;
  const hoy = new Date().toISOString().slice(0, 10);

  return (
    <>
      <Titulo
        titulo="Financiero"
        sub={`${turmaActual ? `Turma "${turmaActual.nome}" — ` : ""}Cobros, facturación histórica y pendientes de la academia presencial. El pago se registra a mano (transferencia, alias, efectivo).`}
        derecha={
          <form action={generarCobrosDelMes}>
            <button className="inline-flex items-center justify-center rounded-full bg-panel-ink px-4 py-2 text-sm font-medium text-white transition hover:opacity-85">
              Generar cobros de este mes
            </button>
          </form>
        }
      />

      <div className="mb-10 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Dato valor={fmtGs(fin.totales.facturado_total)} etiqueta="Facturado (histórico)" />
        <Dato valor={fmtGs(fin.totales.cobrado_total)} etiqueta="Cobrado (histórico)" tono="ok" />
        <Dato valor={fmtGs(fin.totales.pendiente_total)} etiqueta="Pendiente (histórico)" tono={fin.totales.pendiente_total > 0 ? "aviso" : "neutro"} />
        <Dato valor={fmtGs(fin.totales.atrasado_total)} etiqueta="Atrasado (histórico)" tono={fin.totales.atrasado_total > 0 ? "aviso" : "neutro"} />
      </div>

      <Seccion titulo="Filtros">
        <form method="get" className="flex flex-wrap items-end gap-3">
          <label className="flex flex-col gap-1 text-xs text-panel-muted">
            Turma
            <select
              name="turma"
              defaultValue={turmaId ?? ""}
              className="rounded-lg border border-panel-line-strong bg-panel-bg px-3 py-2 text-sm text-panel-ink outline-none focus:border-panel-accent"
            >
              <option value="">Todas</option>
              {turmas.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.nome}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-xs text-panel-muted">
            Estado
            <select
              name="status"
              defaultValue={status ?? ""}
              className="rounded-lg border border-panel-line-strong bg-panel-bg px-3 py-2 text-sm text-panel-ink outline-none focus:border-panel-accent"
            >
              <option value="">Todos</option>
              <option value="pendiente">Pendiente</option>
              <option value="atrasado">Atrasado</option>
              <option value="pagado">Pagado</option>
            </select>
          </label>
          {periodo && <input type="hidden" name="periodo" value={periodo} />}
          <button className="rounded-full bg-panel-ink px-4 py-2 text-sm font-medium text-white transition hover:opacity-85">Filtrar</button>
          {(turmaId || periodo || status) && (
            <a href="/panel/academia/financeiro" className="text-sm font-medium text-panel-faint underline-offset-4 hover:underline">
              Limpiar filtros
            </a>
          )}
        </form>
      </Seccion>

      <Seccion titulo="Por mes" sub="Últimos 12 meses con cobros generados.">
        {fin.por_mes.length === 0 ? (
          <Vacio>Todavía no se generó ningún cobro.</Vacio>
        ) : (
          <div className="mb-4 flex flex-wrap gap-2">
            <a
              href={urlCon({ turma: turmaId, status }, { periodo: undefined })}
              className={`rounded-full border px-3 py-1.5 text-xs font-medium transition ${
                !periodo ? "border-panel-ink bg-panel-ink text-white" : "border-panel-line-strong text-panel-ink hover:bg-panel-surface"
              }`}
            >
              Todos los meses
            </a>
            {fin.por_mes.map((m) => (
              <a
                key={m.periodo}
                href={urlCon({ turma: turmaId, status }, { periodo: m.periodo })}
                className={`rounded-full border px-3 py-1.5 text-xs font-medium transition ${
                  periodo === m.periodo ? "border-panel-ink bg-panel-ink text-white" : "border-panel-line-strong text-panel-ink hover:bg-panel-surface"
                }`}
              >
                {fmtPeriodo(m.periodo)} · {fmtGs(m.cobrado)}
                {m.atrasados > 0 ? ` · ${m.atrasados} atrasados` : ""}
              </a>
            ))}
          </div>
        )}
        <Tabla cabeceras={["Mes", "Facturado", "Cobrado", "Pendiente", "Atrasados"]}>
          {fin.por_mes.map((m) => (
            <tr key={m.periodo}>
              <td className="px-4 py-3 font-medium capitalize">{fmtPeriodo(m.periodo)}</td>
              <td className="px-4 py-3 tabular-nums text-panel-muted">{fmtGs(m.facturado)}</td>
              <td className="px-4 py-3 tabular-nums text-panel-accent">{fmtGs(m.cobrado)}</td>
              <td className="px-4 py-3 tabular-nums text-panel-muted">{fmtGs(m.pendiente)}</td>
              <td className="px-4 py-3 tabular-nums">{m.atrasados > 0 ? <Pildora tono="aviso">{m.atrasados}</Pildora> : "0"}</td>
            </tr>
          ))}
        </Tabla>
      </Seccion>

      <Seccion titulo="Por turma">
        {fin.por_turma.length === 0 ? (
          <Vacio>Todavía no hay turmas creadas.</Vacio>
        ) : (
          <Tabla cabeceras={["Turma", "Cobrado", "Pendiente", "Atrasados"]}>
            {fin.por_turma.map((t) => (
              <tr key={t.turma_id}>
                <td className="px-4 py-3 font-medium">{t.turma_nome ?? "—"}</td>
                <td className="px-4 py-3 tabular-nums text-panel-accent">{fmtGs(t.cobrado_total)}</td>
                <td className="px-4 py-3 tabular-nums text-panel-muted">{fmtGs(t.pendiente_total)}</td>
                <td className="px-4 py-3 tabular-nums">{t.atrasados > 0 ? <Pildora tono="aviso">{t.atrasados}</Pildora> : "0"}</td>
              </tr>
            ))}
          </Tabla>
        )}
      </Seccion>

      <Seccion titulo="Por método de pago" sub="Solo cobros ya marcados como pagados.">
        {fin.por_metodo.length === 0 ? (
          <Vacio>Todavía no hay ningún cobro pagado.</Vacio>
        ) : (
          <Tabla cabeceras={["Método", "Total", "Cantidad"]}>
            {fin.por_metodo.map((m) => (
              <tr key={m.metodo}>
                <td className="px-4 py-3 font-medium">{m.metodo}</td>
                <td className="px-4 py-3 tabular-nums text-panel-muted">{fmtGs(m.total)}</td>
                <td className="px-4 py-3 tabular-nums text-panel-muted">{m.cantidad}</td>
              </tr>
            ))}
          </Tabla>
        )}
      </Seccion>

      <Seccion
        titulo="Cobros"
        sub={`${cobros.length} ${cobros.length === 1 ? "cobro" : "cobros"}${periodo ? ` en ${fmtPeriodo(periodo)}` : ""}${turmaActual ? ` · turma ${turmaActual.nome}` : ""}${status ? ` · ${status}` : ""}.`}
      >
        {cobros.length === 0 ? (
          <Vacio>Ningún cobro con estos filtros.</Vacio>
        ) : (
          <Tabla cabeceras={["Alumno", "Turma", "Mes", "Valor", "Vence", "Estado", "Acciones"]}>
            {cobros.map((c) => {
              const atrasado = !c.pagado_at && c.vence_at < hoy;
              return (
                <tr key={c.id}>
                  <td className="px-4 py-3">
                    <p className="font-medium">{c.alumno_nome}</p>
                    {c.alumno_phone && <p className="text-xs text-panel-faint">{c.alumno_phone}</p>}
                  </td>
                  <td className="px-4 py-3 text-panel-muted">{c.turma_nome ?? "—"}</td>
                  <td className="px-4 py-3 text-panel-muted capitalize">{fmtPeriodo(c.periodo)}</td>
                  <td className="px-4 py-3 tabular-nums text-panel-muted">{fmtGs(c.valor)}</td>
                  <td className="px-4 py-3 text-panel-muted">{fmtFecha(c.vence_at)}</td>
                  <td className="px-4 py-3">
                    {c.pagado_at ? (
                      <Pildora tono="ok">Pagado{c.pago_metodo ? ` · ${c.pago_metodo}` : ""}</Pildora>
                    ) : atrasado ? (
                      <Pildora tono="aviso">Atrasado</Pildora>
                    ) : (
                      <Pildora tono="neutro">Pendiente</Pildora>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    {c.pagado_at ? (
                      <form action={desmarcarPago.bind(null, c.id)}>
                        <button className="rounded-full border border-panel-line-strong px-3 py-1.5 text-xs font-medium text-panel-ink transition hover:bg-panel-surface">
                          Desmarcar
                        </button>
                      </form>
                    ) : (
                      <form action={marcarPago.bind(null, c.id)} className="flex items-center gap-1.5">
                        <input
                          name="metodo"
                          placeholder="transferencia"
                          defaultValue="transferencia"
                          className="w-28 rounded-full border border-panel-line-strong bg-panel-bg px-2.5 py-1.5 text-xs text-panel-ink outline-none focus:border-panel-accent"
                        />
                        <button className="rounded-full bg-panel-accent px-3 py-1.5 text-xs font-medium text-white transition hover:opacity-85">
                          Marcar pago
                        </button>
                      </form>
                    )}
                  </td>
                </tr>
              );
            })}
          </Tabla>
        )}
      </Seccion>
    </>
  );
}
