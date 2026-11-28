import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { Dato, Pildora, Seccion, Tabla, Titulo, Vacio } from "@/components/panel/ui";
import {
  cambiarActivo,
  cambiarActivoTurma,
  desmarcarPago,
  generarCobrosDelMes,
  guardarAlumno,
  guardarTurma,
  marcarPago,
} from "./actions";

export const metadata = { title: "Academia presencial" };

type Alumno = {
  id: string;
  name: string;
  phone: string | null;
  email: string | null;
  plan_valor: number;
  dia_vencimento: number;
  activo: boolean;
  notes: string | null;
  turma_id: string | null;
  turma_nome: string | null;
  cobro_id: string | null;
  vence_at: string | null;
  pagado_at: string | null;
  pago_metodo: string | null;
};
type Resumen = {
  activos: number;
  facturacion_esperada: number;
  cobrado_periodo: number;
  pendiente_periodo: number;
  atrasados: number;
  alumnos: Alumno[];
};
type Turma = {
  id: string;
  nome: string;
  data_inicio: string | null;
  activo: boolean;
  notes: string | null;
  alumnos_total: number;
  alumnos_activos: number;
};

const fmtGs = (n: number) => `Gs. ${Math.round(n).toLocaleString("es-PY")}`;
const fmtFecha = (f: string | null) => (f ? new Date(`${f}T00:00:00`).toLocaleDateString("es-PY") : "—");
const hoy = () => new Date().toISOString().slice(0, 10);

export default function AcademiaPage(props: PageProps<"/panel/academia">) {
  return (
    <Suspense fallback={<div className="h-96" />}>
      <Contenido searchParams={props.searchParams} />
    </Suspense>
  );
}

async function Contenido({ searchParams }: { searchParams: Promise<{ turma?: string }> }) {
  const { turma: turmaId } = await searchParams;
  const supabase = await createClient();

  const [{ data: resData }, { data: turmasData }] = await Promise.all([
    supabase.rpc("admin_academia_resumen", turmaId ? { p_turma_id: turmaId } : {}),
    supabase.rpc("admin_academia_turmas"),
  ]);
  const res = (resData ?? null) as Resumen | null;
  const turmas = (turmasData ?? []) as Turma[];

  if (!res) {
    return (
      <>
        <Titulo titulo="Academia presencial" sub="Alumnos activos, cobros mensuales y facturación." />
        <Vacio>
          Todavía no está lista esta parte: corré supabase/academia-presencial.sql y supabase/academia-turmas.sql en
          el SQL Editor de Supabase (una sola vez cada uno) y recargá esta página.
        </Vacio>
      </>
    );
  }

  const periodoActual = new Date().toLocaleDateString("es-PY", { month: "long", year: "numeric" });
  const turmaActual = turmaId ? turmas.find((t) => t.id === turmaId) : null;

  return (
    <>
      <Titulo
        titulo="Academia presencial"
        sub={`${turmaActual ? `Turma "${turmaActual.nome}" — ` : ""}Alumnos activos, cobros de ${periodoActual} y facturación. El pago se registra a mano (transferencia, alias, efectivo) — no hay cobro automático por tarjeta todavía.`}
        derecha={
          <form action={generarCobrosDelMes}>
            <button className="inline-flex items-center justify-center rounded-full bg-panel-ink px-4 py-2 text-sm font-medium text-white transition hover:opacity-85">
              Generar cobros de este mes
            </button>
          </form>
        }
      />

      {turmas.length > 0 && (
        <div className="mb-8 flex flex-wrap gap-2">
          <a
            href="/panel/academia"
            className={`rounded-full border px-3 py-1.5 text-xs font-medium transition ${
              !turmaId ? "border-panel-ink bg-panel-ink text-white" : "border-panel-line-strong text-panel-ink hover:bg-panel-surface"
            }`}
          >
            Todas las turmas
          </a>
          {turmas.map((t) => (
            <a
              key={t.id}
              href={`/panel/academia?turma=${t.id}`}
              className={`rounded-full border px-3 py-1.5 text-xs font-medium transition ${
                turmaId === t.id ? "border-panel-ink bg-panel-ink text-white" : "border-panel-line-strong text-panel-ink hover:bg-panel-surface"
              } ${!t.activo ? "opacity-50" : ""}`}
            >
              {t.nome} · {t.alumnos_activos}
            </a>
          ))}
        </div>
      )}

      <div className="mb-10 grid grid-cols-2 gap-3 lg:grid-cols-5">
        <Dato valor={res.activos} etiqueta="Alumnos activos" />
        <Dato valor={fmtGs(res.facturacion_esperada)} etiqueta="Facturación esperada" />
        <Dato valor={fmtGs(res.cobrado_periodo)} etiqueta="Cobrado este mes" tono="ok" />
        <Dato valor={fmtGs(res.pendiente_periodo)} etiqueta="Pendiente este mes" tono={res.pendiente_periodo > 0 ? "aviso" : "neutro"} />
        <Dato valor={res.atrasados} etiqueta="Cobros atrasados" tono={res.atrasados > 0 ? "aviso" : "neutro"} />
      </div>

      <Seccion titulo="Turmas" sub="Cada turma agrupa alumnos que empezaron en una fecha distinta.">
        <details className="group mb-4 rounded-2xl border border-panel-line bg-panel-surface open:bg-panel-bg">
          <summary className="cursor-pointer select-none px-5 py-4 text-sm font-medium text-panel-ink">+ Nueva turma</summary>
          <div className="border-t border-panel-line px-5 py-5">
            <FormTurma />
          </div>
        </details>

        {turmas.length === 0 ? (
          <Vacio>Todavía no creaste ninguna turma.</Vacio>
        ) : (
          <Tabla cabeceras={["Turma", "Inicio", "Alumnos", "Estado", "Acciones"]}>
            {turmas.map((t) => (
              <tr key={t.id} className={t.activo ? "" : "opacity-50"}>
                <td className="px-4 py-3">
                  <p className="font-medium">{t.nome}</p>
                  {t.notes && <p className="text-xs text-panel-faint">{t.notes}</p>}
                </td>
                <td className="px-4 py-3 text-panel-muted">{fmtFecha(t.data_inicio)}</td>
                <td className="px-4 py-3 text-panel-muted">
                  {t.alumnos_activos} activos{t.alumnos_total !== t.alumnos_activos ? ` (${t.alumnos_total} en total)` : ""}
                </td>
                <td className="px-4 py-3">
                  <Pildora tono={t.activo ? "ok" : "neutro"}>{t.activo ? "Activa" : "Inactiva"}</Pildora>
                </td>
                <td className="px-4 py-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <form action={cambiarActivoTurma.bind(null, t.id, !t.activo)}>
                      <button className="rounded-full border border-panel-line-strong px-3 py-1.5 text-xs font-medium text-panel-ink transition hover:bg-panel-surface">
                        {t.activo ? "Desactivar" : "Activar"}
                      </button>
                    </form>
                    <details>
                      <summary className="cursor-pointer select-none rounded-full border border-panel-line-strong px-3 py-1.5 text-xs font-medium text-panel-ink transition hover:bg-panel-surface">
                        Editar
                      </summary>
                      <div className="mt-2 w-72 rounded-xl border border-panel-line bg-panel-surface p-4">
                        <FormTurma turma={t} />
                      </div>
                    </details>
                  </div>
                </td>
              </tr>
            ))}
          </Tabla>
        )}
      </Seccion>

      <Seccion titulo="Agregar alumno">
        <details className="group rounded-2xl border border-panel-line bg-panel-surface open:bg-panel-bg">
          <summary className="cursor-pointer select-none px-5 py-4 text-sm font-medium text-panel-ink">
            + Nuevo alumno
          </summary>
          <div className="border-t border-panel-line px-5 py-5">
            <FormAlumno turmas={turmas} turmaSugerida={turmaId} />
          </div>
        </details>
      </Seccion>

      <Seccion titulo="Alumnos" sub={`${res.alumnos.length} en total (activos e inactivos).`}>
        {res.alumnos.length === 0 ? (
          <Vacio>Todavía no cargaste ningún alumno{turmaActual ? " en esta turma" : ""}.</Vacio>
        ) : (
          <Tabla cabeceras={["Alumno", "Turma", "WhatsApp", "Cuota", "Vence", "Estado", "Acciones"]}>
            {res.alumnos.map((a) => {
              const atrasado = Boolean(a.cobro_id && !a.pagado_at && a.vence_at && a.vence_at < hoy());
              return (
                <tr key={a.id} className={a.activo ? "" : "opacity-50"}>
                  <td className="px-4 py-3">
                    <p className="font-medium">{a.name}</p>
                    {a.notes && <p className="text-xs text-panel-faint">{a.notes}</p>}
                  </td>
                  <td className="px-4 py-3 text-panel-muted">
                    {a.turma_nome ? <Pildora>{a.turma_nome}</Pildora> : <span className="text-panel-faint">—</span>}
                  </td>
                  <td className="px-4 py-3 text-panel-muted">{a.phone ?? "—"}</td>
                  <td className="px-4 py-3 tabular-nums text-panel-muted">{fmtGs(a.plan_valor)}</td>
                  <td className="px-4 py-3 text-panel-muted">{a.vence_at ? new Date(a.vence_at).toLocaleDateString("es-PY") : "—"}</td>
                  <td className="px-4 py-3">
                    {!a.activo ? (
                      <Pildora>Inactivo</Pildora>
                    ) : !a.cobro_id ? (
                      <Pildora>Sin generar</Pildora>
                    ) : a.pagado_at ? (
                      <Pildora tono="ok">Pagado{a.pago_metodo ? ` · ${a.pago_metodo}` : ""}</Pildora>
                    ) : atrasado ? (
                      <Pildora tono="aviso">Atrasado</Pildora>
                    ) : (
                      <Pildora tono="neutro">Pendiente</Pildora>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap items-center gap-2">
                      {a.cobro_id &&
                        (a.pagado_at ? (
                          <form action={desmarcarPago.bind(null, a.cobro_id)}>
                            <button className="rounded-full border border-panel-line-strong px-3 py-1.5 text-xs font-medium text-panel-ink transition hover:bg-panel-surface">
                              Desmarcar
                            </button>
                          </form>
                        ) : (
                          <form action={marcarPago.bind(null, a.cobro_id)} className="flex items-center gap-1.5">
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
                        ))}
                      <form action={cambiarActivo.bind(null, a.id, !a.activo)}>
                        <button className="rounded-full border border-panel-line-strong px-3 py-1.5 text-xs font-medium text-panel-ink transition hover:bg-panel-surface">
                          {a.activo ? "Desactivar" : "Activar"}
                        </button>
                      </form>
                      <details>
                        <summary className="cursor-pointer select-none rounded-full border border-panel-line-strong px-3 py-1.5 text-xs font-medium text-panel-ink transition hover:bg-panel-surface">
                          Editar
                        </summary>
                        <div className="mt-2 w-72 rounded-xl border border-panel-line bg-panel-surface p-4">
                          <FormAlumno alumno={a} turmas={turmas} />
                        </div>
                      </details>
                    </div>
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

function FormTurma({ turma }: { turma?: Turma }) {
  return (
    <form action={guardarTurma} className="grid gap-3 sm:grid-cols-2">
      {turma && <input type="hidden" name="id" value={turma.id} />}
      <label className="block text-sm sm:col-span-2">
        <span className="mb-1 block text-xs font-medium text-panel-muted">Nombre de la turma</span>
        <input
          name="nome"
          required
          placeholder="Ej: Turma enero 2027"
          defaultValue={turma?.nome}
          className="w-full rounded-lg border border-panel-line-strong bg-panel-bg px-3 py-2 text-sm text-panel-ink outline-none focus:border-panel-accent"
        />
      </label>
      <label className="block text-sm">
        <span className="mb-1 block text-xs font-medium text-panel-muted">Fecha de inicio</span>
        <input
          name="data_inicio"
          type="date"
          defaultValue={turma?.data_inicio ?? ""}
          className="w-full rounded-lg border border-panel-line-strong bg-panel-bg px-3 py-2 text-sm text-panel-ink outline-none focus:border-panel-accent"
        />
      </label>
      <label className="block text-sm">
        <span className="mb-1 block text-xs font-medium text-panel-muted">Notas (opcional)</span>
        <input
          name="notes"
          defaultValue={turma?.notes ?? ""}
          className="w-full rounded-lg border border-panel-line-strong bg-panel-bg px-3 py-2 text-sm text-panel-ink outline-none focus:border-panel-accent"
        />
      </label>
      <label className="flex items-center gap-2 text-sm sm:col-span-2">
        <input type="checkbox" name="activo" defaultChecked={turma?.activo ?? true} className="h-4 w-4 rounded border-panel-line-strong" />
        Turma activa
      </label>
      <div className="sm:col-span-2">
        <button className="inline-flex items-center justify-center rounded-full bg-panel-ink px-4 py-2 text-sm font-medium text-white transition hover:opacity-85">
          {turma ? "Guardar cambios" : "Crear turma"}
        </button>
      </div>
    </form>
  );
}

function FormAlumno({ alumno, turmas, turmaSugerida }: { alumno?: Alumno; turmas: Turma[]; turmaSugerida?: string }) {
  return (
    <form action={guardarAlumno} className="grid gap-3 sm:grid-cols-2">
      {alumno && <input type="hidden" name="id" value={alumno.id} />}
      <label className="block text-sm sm:col-span-2">
        <span className="mb-1 block text-xs font-medium text-panel-muted">Nombre</span>
        <input
          name="name"
          required
          defaultValue={alumno?.name}
          className="w-full rounded-lg border border-panel-line-strong bg-panel-bg px-3 py-2 text-sm text-panel-ink outline-none focus:border-panel-accent"
        />
      </label>
      <label className="block text-sm sm:col-span-2">
        <span className="mb-1 block text-xs font-medium text-panel-muted">Turma</span>
        <select
          name="turma_id"
          defaultValue={alumno?.turma_id ?? turmaSugerida ?? ""}
          className="w-full rounded-lg border border-panel-line-strong bg-panel-bg px-3 py-2 text-sm text-panel-ink outline-none focus:border-panel-accent"
        >
          <option value="">Sin turma</option>
          {turmas.map((t) => (
            <option key={t.id} value={t.id}>
              {t.nome}
              {!t.activo ? " (inactiva)" : ""}
            </option>
          ))}
        </select>
      </label>
      <label className="block text-sm">
        <span className="mb-1 block text-xs font-medium text-panel-muted">WhatsApp (con código de país)</span>
        <input
          name="phone"
          placeholder="+595981234567"
          defaultValue={alumno?.phone ?? ""}
          className="w-full rounded-lg border border-panel-line-strong bg-panel-bg px-3 py-2 text-sm text-panel-ink outline-none focus:border-panel-accent"
        />
      </label>
      <label className="block text-sm">
        <span className="mb-1 block text-xs font-medium text-panel-muted">Email (opcional)</span>
        <input
          name="email"
          type="email"
          defaultValue={alumno?.email ?? ""}
          className="w-full rounded-lg border border-panel-line-strong bg-panel-bg px-3 py-2 text-sm text-panel-ink outline-none focus:border-panel-accent"
        />
      </label>
      <label className="block text-sm">
        <span className="mb-1 block text-xs font-medium text-panel-muted">Cuota mensual (Gs.)</span>
        <input
          name="plan_valor"
          required
          inputMode="numeric"
          placeholder="300000"
          defaultValue={alumno?.plan_valor}
          className="w-full rounded-lg border border-panel-line-strong bg-panel-bg px-3 py-2 text-sm text-panel-ink outline-none focus:border-panel-accent"
        />
      </label>
      <label className="block text-sm">
        <span className="mb-1 block text-xs font-medium text-panel-muted">Día de vencimiento</span>
        <input
          name="dia_vencimento"
          type="number"
          min={1}
          max={28}
          defaultValue={alumno?.dia_vencimento ?? 10}
          className="w-full rounded-lg border border-panel-line-strong bg-panel-bg px-3 py-2 text-sm text-panel-ink outline-none focus:border-panel-accent"
        />
      </label>
      <label className="block text-sm sm:col-span-2">
        <span className="mb-1 block text-xs font-medium text-panel-muted">Notas (opcional)</span>
        <input
          name="notes"
          defaultValue={alumno?.notes ?? ""}
          className="w-full rounded-lg border border-panel-line-strong bg-panel-bg px-3 py-2 text-sm text-panel-ink outline-none focus:border-panel-accent"
        />
      </label>
      <label className="flex items-center gap-2 text-sm sm:col-span-2">
        <input type="checkbox" name="activo" defaultChecked={alumno?.activo ?? true} className="h-4 w-4 rounded border-panel-line-strong" />
        Alumno activo
      </label>
      <div className="sm:col-span-2">
        <button className="inline-flex items-center justify-center rounded-full bg-panel-ink px-4 py-2 text-sm font-medium text-white transition hover:opacity-85">
          {alumno ? "Guardar cambios" : "Agregar alumno"}
        </button>
      </div>
    </form>
  );
}
