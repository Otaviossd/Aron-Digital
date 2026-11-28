import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { Dato, Pildora, Seccion, Tabla, Titulo, Vacio } from "@/components/panel/ui";
import { cambiarActivo, desmarcarPago, generarCobrosDelMes, guardarAlumno, marcarPago } from "./actions";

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

const fmtGs = (n: number) => `Gs. ${Math.round(n).toLocaleString("es-PY")}`;
const hoy = () => new Date().toISOString().slice(0, 10);

export default function AcademiaPage() {
  return (
    <Suspense fallback={<div className="h-96" />}>
      <Contenido />
    </Suspense>
  );
}

async function Contenido() {
  const supabase = await createClient();
  const { data } = await supabase.rpc("admin_academia_resumen");
  const res = (data ?? null) as Resumen | null;

  if (!res) {
    return (
      <>
        <Titulo titulo="Academia presencial" sub="Alumnos activos, cobros mensuales y facturación." />
        <Vacio>
          Todavía no está lista esta parte: corré supabase/academia-presencial.sql en el SQL Editor de Supabase (una
          sola vez) y recargá esta página.
        </Vacio>
      </>
    );
  }

  const periodoActual = new Date().toLocaleDateString("es-PY", { month: "long", year: "numeric" });

  return (
    <>
      <Titulo
        titulo="Academia presencial"
        sub={`Alumnos activos, cobros de ${periodoActual} y facturación. El pago se registra a mano (transferencia, alias, efectivo) — no hay cobro automático por tarjeta todavía.`}
        derecha={
          <form action={generarCobrosDelMes}>
            <button className="inline-flex items-center justify-center rounded-full bg-panel-ink px-4 py-2 text-sm font-medium text-white transition hover:opacity-85">
              Generar cobros de este mes
            </button>
          </form>
        }
      />

      <div className="mb-10 grid grid-cols-2 gap-3 lg:grid-cols-5">
        <Dato valor={res.activos} etiqueta="Alumnos activos" />
        <Dato valor={fmtGs(res.facturacion_esperada)} etiqueta="Facturación esperada" />
        <Dato valor={fmtGs(res.cobrado_periodo)} etiqueta="Cobrado este mes" tono="ok" />
        <Dato valor={fmtGs(res.pendiente_periodo)} etiqueta="Pendiente este mes" tono={res.pendiente_periodo > 0 ? "aviso" : "neutro"} />
        <Dato valor={res.atrasados} etiqueta="Cobros atrasados" tono={res.atrasados > 0 ? "aviso" : "neutro"} />
      </div>

      <Seccion titulo="Agregar alumno">
        <details className="group rounded-2xl border border-panel-line bg-panel-surface open:bg-panel-bg">
          <summary className="cursor-pointer select-none px-5 py-4 text-sm font-medium text-panel-ink">
            + Nuevo alumno
          </summary>
          <div className="border-t border-panel-line px-5 py-5">
            <FormAlumno />
          </div>
        </details>
      </Seccion>

      <Seccion titulo="Alumnos" sub={`${res.alumnos.length} en total (activos e inactivos).`}>
        {res.alumnos.length === 0 ? (
          <Vacio>Todavía no cargaste ningún alumno.</Vacio>
        ) : (
          <Tabla cabeceras={["Alumno", "WhatsApp", "Cuota", "Vence", "Estado", "Acciones"]}>
            {res.alumnos.map((a) => {
              const atrasado = Boolean(a.cobro_id && !a.pagado_at && a.vence_at && a.vence_at < hoy());
              return (
                <tr key={a.id} className={a.activo ? "" : "opacity-50"}>
                  <td className="px-4 py-3">
                    <p className="font-medium">{a.name}</p>
                    {a.notes && <p className="text-xs text-panel-faint">{a.notes}</p>}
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
                          <FormAlumno alumno={a} />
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

function FormAlumno({ alumno }: { alumno?: Alumno }) {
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
