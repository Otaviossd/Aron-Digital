import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { cambiarActivo } from "@/app/panel/acciones";
import { BotonImprimir } from "@/components/panel/Cliente";
import { FormAlumno, type AlumnoForm } from "@/components/panel/Formularios";
import Icono, { IconoWhatsapp } from "@/components/panel/Icono";
import {
  AvisoOk,
  AvisoSql,
  Cajon,
  Campo,
  CampoBuscar,
  Chips,
  Encabezado,
  Estado,
  Filtros,
  Kpi,
  LinkBoton,
  TablaPanel,
  Tarjeta,
  Vacio,
  claseAccion,
  claseAccionGris,
  claseCampo,
  td,
} from "@/components/panel/ui";
import {
  ETIQUETA_ROL,
  ORIGENES,
  conParams,
  fmtGs,
  fmtPct,
  fmtPeriodo,
  hoyPY,
  leerParams,
  limpiarBusqueda,
  periodoActual,
  sesionPanel,
  waLink,
  type Grupo,
  type Params,
  type ResumenAcademia,
} from "@/lib/panel";

export const metadata = { title: "Alumnos" };

const BASE = "/panel/academia";
const FILTROS = ["grupo", "estado", "pago", "origen", "q"] as const;

type Alumno = AlumnoForm & { created_at: string };
type CobroMes = { id: string; alumno_id: string; valor: number; vence_at: string; pagado_at: string | null; pago_metodo: string | null };

export default function AlumnosPage(props: PageProps<"/panel/academia">) {
  return (
    <Suspense fallback={<div className="h-96" />}>
      <Contenido searchParams={props.searchParams} />
    </Suspense>
  );
}

async function Contenido({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = leerParams(await searchParams);
  const s = await sesionPanel();
  if (!s) redirect("/equipo");
  const { supabase } = s;

  const periodo = periodoActual();
  const hoy = hoyPY();
  const estado = sp.estado ?? "activos";
  const q = limpiarBusqueda(sp.q);

  let consulta = supabase
    .from("academia_alumnos")
    .select("id, name, phone, email, plan_valor, dia_vencimento, activo, notes, turma_id, origen, created_at")
    .order("name")
    .limit(1000);
  if (estado === "activos") consulta = consulta.eq("activo", true);
  if (estado === "inactivos") consulta = consulta.eq("activo", false);
  if (sp.grupo === "sin") consulta = consulta.is("turma_id", null);
  else if (sp.grupo) consulta = consulta.eq("turma_id", sp.grupo);
  if (sp.origen) consulta = consulta.eq("origen", sp.origen);
  if (q) consulta = consulta.or(`name.ilike.%${q}%,phone.ilike.%${q}%,email.ilike.%${q}%`);

  const [{ data: alumnosD, error }, { data: gruposD }, { data: cobrosD }, { data: resD }] = await Promise.all([
    consulta,
    supabase.rpc("admin_academia_turmas"),
    supabase.from("academia_cobros").select("id, alumno_id, valor, vence_at, pagado_at, pago_metodo").eq("periodo", periodo),
    supabase.rpc("admin_academia_resumen"),
  ]);

  if (error) {
    return (
      <Tarjeta className="p-6">
        <AvisoSql />
      </Tarjeta>
    );
  }

  const grupos = (gruposD ?? []) as Grupo[];
  const nombreGrupo = new Map(grupos.map((g) => [g.id, g.nome]));
  const cobroDe = new Map(((cobrosD ?? []) as CobroMes[]).map((c) => [c.alumno_id, c]));
  const res = (resD ?? null) as ResumenAcademia | null;

  const situacion = (a: Alumno) => {
    const c = cobroDe.get(a.id);
    if (!c) return "sin-generar";
    if (c.pagado_at) return "al-dia";
    return c.vence_at < hoy ? "atrasado" : "pendiente";
  };
  let alumnos = (alumnosD ?? []) as Alumno[];
  if (sp.pago) alumnos = alumnos.filter((a) => a.activo && situacion(a) === sp.pago);

  const cobros = (cobrosD ?? []) as CobroMes[];
  const pagados = cobros.filter((c) => c.pagado_at).length;
  const atrasadosMes = cobros.filter((c) => !c.pagado_at && c.vence_at < hoy).length;
  const enGrupos = grupos.reduce((t, g) => t + g.alumnos_activos, 0);
  const sinGrupo = Math.max(0, (res?.activos ?? 0) - enGrupos);

  const actuales: Params = Object.fromEntries(FILTROS.map((k) => [k, sp[k]]));
  const hayFiltros = FILTROS.some((k) => sp[k]);
  const aqui = conParams(BASE, actuales, {});
  const urlCajon = conParams(BASE, { ...actuales, nuevo: sp.nuevo, editar: sp.editar, nombre: sp.nombre, tel: sp.tel, email: sp.email, de: sp.de }, {});

  let editando: Alumno | null = null;
  if (sp.editar) {
    editando = alumnos.find((a) => a.id === sp.editar) ?? null;
    if (!editando) {
      const { data } = await supabase.from("academia_alumnos").select("*").eq("id", sp.editar).maybeSingle();
      editando = (data ?? null) as Alumno | null;
    }
  }

  const tituloTabla = `${estado === "inactivos" ? "Alumnos inactivos" : estado === "todos" ? "Todos los alumnos" : "Alumnos activos"}${
    sp.grupo ? ` · ${sp.grupo === "sin" ? "Sin grupo" : (nombreGrupo.get(sp.grupo) ?? "Grupo")}` : ""
  }`;
  const mesCorto = fmtPeriodo(periodo, true);

  return (
    <>
      <AvisoOk texto={sp.ok} />

      <Chips
        className="mb-5"
        items={[
          { href: conParams(BASE, actuales, { grupo: null }), label: "Todos", icono: "alumnos", activo: !sp.grupo, cuenta: res?.activos },
          ...grupos
            .filter((g) => g.activo)
            .map((g) => ({ href: conParams(BASE, actuales, { grupo: g.id }), label: g.nome, icono: "grupos" as const, activo: sp.grupo === g.id, cuenta: g.alumnos_activos })),
          ...(sinGrupo > 0 ? [{ href: conParams(BASE, actuales, { grupo: "sin" }), label: "Sin grupo", activo: sp.grupo === "sin", cuenta: sinGrupo }] : []),
        ]}
      />

      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-5">
        <Kpi icono="alumnos" etiqueta="Alumnos activos" valor={res?.activos ?? 0} nota={`+${res?.nuevos_30d ?? 0} en los últimos 30 días`} />
        <Kpi
          icono="check"
          tono="ok"
          etiqueta={`Al día en ${mesCorto}`}
          valor={pagados}
          nota={cobros.length ? `${fmtPct(pagados, cobros.length)} de ${cobros.length} cobros` : "Cobros del mes sin generar"}
          progreso={cobros.length ? pagados / cobros.length : 0}
          href={conParams(BASE, {}, { pago: "al-dia" })}
        />
        <Kpi icono="alerta" tono={atrasadosMes ? "rojo" : "neutro"} etiqueta={`Atrasados en ${mesCorto}`} valor={atrasadosMes} nota="Ya pasó el día de vencimiento" href={conParams(BASE, {}, { pago: "atrasado" })} />
        <Kpi icono="grupos" tono={sinGrupo ? "aviso" : "neutro"} etiqueta="Sin grupo asignado" valor={sinGrupo} nota={`${grupos.filter((g) => g.activo).length} grupos activos`} href={conParams(BASE, {}, { grupo: "sin" })} />
        <Kpi icono="financiero" etiqueta="Facturación esperada" valor={fmtGs(res?.facturacion_esperada)} nota="Por mes, con los activos de hoy" />
      </div>

      <Tarjeta>
        <Encabezado
          icono="alumnos"
          titulo="Alumnos"
          sub={`Academia presencial · ${fmtPeriodo(periodo)}`}
          rol={`${ETIQUETA_ROL[s.rol]} (podés editar)`}
          acciones={
            <>
              <BotonImprimir />
              <LinkBoton href={conParams("/panel/exportar", { ...actuales, tipo: "alumnos" }, {})} icono="descargar" externo>
                Exportar CSV
              </LinkBoton>
              <Link href={conParams(BASE, actuales, { nuevo: "1" })} scroll={false} className="inline-flex h-9 items-center gap-1.5 rounded-full bg-panel-accent px-4 text-[13px] font-medium text-white shadow-[0_2px_8px_rgba(229,56,59,0.3)] transition hover:bg-panel-accent-hover">
                <Icono n="mas" className="h-4 w-4" /> Nuevo alumno
              </Link>
            </>
          }
        />

        <Filtros limpiarHref={BASE} hayFiltros={hayFiltros}>
          <Campo etiqueta="Buscar" className="sm:col-span-2">
            <CampoBuscar valor={sp.q} placeholder="Nombre, WhatsApp o email" />
          </Campo>
          <Campo etiqueta="Grupo">
            <select name="grupo" defaultValue={sp.grupo ?? ""} className={claseCampo}>
              <option value="">Todos los grupos</option>
              {grupos.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.nome}
                </option>
              ))}
              <option value="sin">Sin grupo</option>
            </select>
          </Campo>
          <Campo etiqueta="Estado">
            <select name="estado" defaultValue={estado} className={claseCampo}>
              <option value="activos">Solo activos</option>
              <option value="inactivos">Solo inactivos</option>
              <option value="todos">Todos</option>
            </select>
          </Campo>
          <Campo etiqueta={`Pago de ${mesCorto}`}>
            <select name="pago" defaultValue={sp.pago ?? ""} className={claseCampo}>
              <option value="">Cualquiera</option>
              <option value="al-dia">Al día</option>
              <option value="pendiente">Pendiente</option>
              <option value="atrasado">Atrasado</option>
              <option value="sin-generar">Sin generar</option>
            </select>
          </Campo>
          <Campo etiqueta="¿De dónde vino?">
            <select name="origen" defaultValue={sp.origen ?? ""} className={claseCampo}>
              <option value="">Cualquier origen</option>
              {ORIGENES.map((o) => (
                <option key={o} value={o}>
                  {o}
                </option>
              ))}
            </select>
          </Campo>
        </Filtros>

        <TablaPanel
          titulo={tituloTabla}
          cuenta={alumnos.length}
          cabeceras={["Alumno", "WhatsApp", "Grupo", { t: "Cuota", derecha: true }, "Vence", `Pago ${mesCorto}`, "Estado", { t: "Acciones", derecha: true }]}
          vacio={
            alumnos.length === 0 ? (
              <Vacio icono="alumnos">
                {hayFiltros ? "Ningún alumno con estos filtros." : "Todavía no hay alumnos. Agregá el primero con “Nuevo alumno”."}
              </Vacio>
            ) : undefined
          }
          pie={`El estado de pago es del cobro de ${fmtPeriodo(periodo).toLowerCase()}. Para registrar pagos, andá a Cobros y finanzas.`}
        >
          {alumnos.map((a) => {
            const sit = situacion(a);
            const wa = waLink(a.phone);
            return (
              <tr key={a.id} className={a.activo ? "" : "opacity-55"}>
                <td className={td}>
                  <p className="font-semibold">{a.name}</p>
                  <p className="text-[12px] text-panel-faint">{[a.email, a.origen].filter(Boolean).join(" · ") || "—"}</p>
                </td>
                <td className={td}>
                  {a.phone ? (
                    <span className="inline-flex items-center gap-2 whitespace-nowrap text-panel-muted">
                      {a.phone}
                      {wa && (
                        <a href={wa} target="_blank" rel="noreferrer" aria-label={`WhatsApp de ${a.name}`} className="text-[#1faa53] transition hover:opacity-75">
                          <IconoWhatsapp />
                        </a>
                      )}
                    </span>
                  ) : (
                    <span className="text-panel-faint">—</span>
                  )}
                </td>
                <td className={td}>{a.turma_id ? <span className="whitespace-nowrap">{nombreGrupo.get(a.turma_id) ?? "—"}</span> : <span className="text-panel-faint">Sin grupo</span>}</td>
                <td className={`${td} whitespace-nowrap text-right font-semibold tabular-nums`}>{fmtGs(a.plan_valor)}</td>
                <td className={`${td} whitespace-nowrap text-panel-muted`}>Día {a.dia_vencimento}</td>
                <td className={td}>
                  {!a.activo ? (
                    <span className="text-panel-faint">—</span>
                  ) : sit === "al-dia" ? (
                    <Estado tono="ok">Pagado</Estado>
                  ) : sit === "atrasado" ? (
                    <Estado tono="rojo">Atrasado</Estado>
                  ) : sit === "pendiente" ? (
                    <Estado tono="aviso">Pendiente</Estado>
                  ) : (
                    <Estado>Sin generar</Estado>
                  )}
                </td>
                <td className={td}>{a.activo ? <Estado tono="ok">Activo</Estado> : <Estado>Inactivo</Estado>}</td>
                <td className={td}>
                  <div className="flex items-center justify-end gap-1.5">
                    <Link href={conParams(BASE, actuales, { editar: a.id })} scroll={false} className={claseAccion}>
                      <Icono n="editar" className="h-3.5 w-3.5" /> Editar
                    </Link>
                    <form action={cambiarActivo.bind(null, a.id, !a.activo, aqui)}>
                      <button className={claseAccionGris} title={a.activo ? "Desactivar (deja de generar cobros)" : "Activar"}>
                        <Icono n="apagar" className="h-3.5 w-3.5" /> {a.activo ? "Desactivar" : "Activar"}
                      </button>
                    </form>
                  </div>
                </td>
              </tr>
            );
          })}
        </TablaPanel>
      </Tarjeta>

      {sp.nuevo && (
        <Cajon titulo="Nuevo alumno" sub="Academia presencial" cerrarHref={aqui} error={sp.error}>
          <FormAlumno grupos={grupos} volver={urlCajon} prefill={{ nombre: sp.nombre, tel: sp.tel, email: sp.email, origen: sp.de, grupo: sp.grupo && sp.grupo !== "sin" ? sp.grupo : undefined }} />
        </Cajon>
      )}
      {editando && (
        <Cajon titulo={`Editar · ${editando.name}`} sub="Academia presencial" cerrarHref={aqui} error={sp.error}>
          <FormAlumno alumno={editando} grupos={grupos} volver={urlCajon} />
        </Cajon>
      )}
    </>
  );
}
