import { Suspense } from "react";
import { redirect } from "next/navigation";
import { BotonActivo, SelectGrupo } from "@/components/panel/AccionesAcademia";
import { LinkPanel } from "@/components/panel/Navegacion";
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
  fmtFecha,
  leerParams,
  limpiarBusqueda,
  mensajeCobro,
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
type CobroMes = { id: string; alumno_id: string; periodo: string; valor: number; pagado_gs: number; vence_at: string; pagado_at: string | null; pago_metodo: string | null };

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
    .select("id, name, phone, email, plan_valor, dia_vencimento, inicio, activo, notes, turma_id, origen, created_at")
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
    // El cobro que importa de cada alumno: el de este mes o, si todavía no empezó, el de su primer mes.
    supabase.from("academia_cobros").select("id, alumno_id, periodo, valor, pagado_gs, vence_at, pagado_at, pago_metodo").gte("periodo", periodo).order("periodo").limit(3000),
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
  const cobroDe = new Map<string, CobroMes>();
  for (const c of (cobrosD ?? []) as CobroMes[]) if (!cobroDe.has(c.alumno_id)) cobroDe.set(c.alumno_id, c);
  const res = (resD ?? null) as ResumenAcademia | null;

  const situacion = (a: Alumno) => {
    const c = cobroDe.get(a.id);
    if (!c) return "sin-generar";
    if (c.pagado_at) return "al-dia";
    if (Number(c.pagado_gs) > 0) return "sena";
    return c.vence_at < hoy ? "atrasado" : "pendiente";
  };
  let alumnos = (alumnosD ?? []) as Alumno[];
  if (sp.pago) alumnos = alumnos.filter((a) => a.activo && situacion(a) === sp.pago);

  const cobros = [...cobroDe.values()];
  const pagados = cobros.filter((c) => c.pagado_at).length;
  const atrasadosMes = cobros.filter((c) => !c.pagado_at && c.vence_at < hoy).length;
  const conSena = cobros.filter((c) => !c.pagado_at && Number(c.pagado_gs) > 0);
  const faltaSenas = conSena.reduce((t, c) => t + Number(c.valor) - Number(c.pagado_gs), 0);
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
  const opcionesGrupo = grupos.filter((g) => g.activo).map((g) => ({ id: g.id, nome: g.nome, cuenta: g.alumnos_activos }));

  return (
    <>
      <AvisoOk texto={sp.ok} />

      <Chips
        className="mb-5"
        items={[
          { href: conParams(BASE, actuales, { grupo: null }), label: "Todos", icono: "alumnos", activo: !sp.grupo, cuenta: res?.activos },
          ...grupos
            .filter((g) => g.activo && (g.alumnos_activos > 0 || sp.grupo === g.id))
            .sort((a, b) => a.nome.localeCompare(b.nome))
            .map((g) => ({ href: conParams(BASE, actuales, { grupo: g.id }), label: g.nome, icono: "grupos" as const, activo: sp.grupo === g.id, cuenta: g.alumnos_activos })),
          ...(sinGrupo > 0 ? [{ href: conParams(BASE, actuales, { grupo: "sin" }), label: "Sin grupo", activo: sp.grupo === "sin", cuenta: sinGrupo }] : []),
        ]}
      />

      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-6">
        <Kpi icono="alumnos" etiqueta="Alumnos activos" valor={res?.activos ?? 0} nota={`+${res?.nuevos_30d ?? 0} en los últimos 30 días`} />
        <Kpi
          icono="check"
          tono="ok"
          etiqueta="Pagaron todo"
          valor={pagados}
          nota={cobros.length ? `${fmtPct(pagados, cobros.length)} de ${cobros.length} · cuota actual o primera` : "Cobros sin generar"}
          progreso={cobros.length ? pagados / cobros.length : 0}
          href={conParams(BASE, {}, { pago: "al-dia" })}
        />
        <Kpi icono="reloj" tono={conSena.length ? "aviso" : "neutro"} etiqueta="Pagaron solo seña" valor={conSena.length} nota={conSena.length ? `Falta cobrar ${fmtGs(faltaSenas)}` : "Nadie debe resto"} href={conParams(BASE, {}, { pago: "sena" })} />
        <Kpi icono="alerta" tono={atrasadosMes ? "rojo" : "neutro"} etiqueta="Atrasados" valor={atrasadosMes} nota="Ya pasó el día de vencimiento" href={conParams(BASE, {}, { pago: "atrasado" })} />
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
              <LinkPanel href={conParams(BASE, actuales, { nuevo: "1" })} className="inline-flex h-9 items-center gap-1.5 rounded-full bg-panel-accent px-4 text-[13px] font-medium text-white shadow-[0_2px_8px_rgba(229,56,59,0.3)] transition hover:bg-panel-accent-hover active:scale-95">
                <Icono n="mas" className="h-4 w-4" /> Nuevo alumno
              </LinkPanel>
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
          <Campo etiqueta="Pago">
            <select name="pago" defaultValue={sp.pago ?? ""} className={claseCampo}>
              <option value="">Cualquiera</option>
              <option value="al-dia">Pagó todo</option>
              <option value="sena">Pagó solo seña</option>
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
          cabeceras={["Alumno", "WhatsApp", "Grupo", { t: "Cuota", derecha: true }, "Vence", "Pago", { t: "Acciones", derecha: true }]}
          vacio={
            alumnos.length === 0 ? (
              <Vacio icono="alumnos">
                {hayFiltros ? "Ningún alumno con estos filtros." : "Todavía no hay alumnos. Agregá el primero con “Nuevo alumno”."}
              </Vacio>
            ) : undefined
          }
          pie="El pago es de la cuota de este mes o, si todavía no empezó las clases, de su primer mes. Para cambiar de grupo, elegí otro en la lista: se guarda solo. Para registrar pagos, andá a Cobros y finanzas."
        >
          {alumnos.map((a) => {
            const sit = situacion(a);
            const c = cobroDe.get(a.id);
            const falta = c && !c.pagado_at ? Number(c.valor) - Number(c.pagado_gs) : 0;
            const wa = waLink(a.phone);
            const waCobro = c && falta > 0 ? waLink(a.phone, mensajeCobro({ nombre: a.name, periodo: c.periodo, valor: Number(c.valor), vence_at: c.vence_at, pagado: Number(c.pagado_gs) })) : null;
            const inicio = a.inicio;
            return (
              <tr key={a.id} className={a.activo ? "" : "opacity-55"}>
                <td className={td}>
                  <p className="font-semibold">{a.name}</p>
                  <p className="text-[12px] text-panel-faint">{[a.email, a.origen, a.activo ? null : "Inactivo"].filter(Boolean).join(" · ") || "—"}</p>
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
                <td className={td}>
                  <SelectGrupo alumnoId={a.id} actual={a.turma_id} grupos={opcionesGrupo} />
                </td>
                <td className={`${td} whitespace-nowrap text-right font-semibold tabular-nums`}>{fmtGs(a.plan_valor)}</td>
                <td className={`${td} whitespace-nowrap`}>
                  <p className="text-panel-ink">Todos los {a.dia_vencimento}</p>
                  {inicio && inicio >= hoy && <p className="text-[12px] text-panel-info">1ª clase {fmtFecha(inicio)}</p>}
                </td>
                <td className={td}>
                  {!a.activo ? (
                    <span className="text-panel-faint">—</span>
                  ) : sit === "al-dia" ? (
                    <Estado tono="ok">Pagó todo</Estado>
                  ) : sit === "sena" ? (
                    <div>
                      <Estado tono="aviso">Seña {fmtGs(Number(c?.pagado_gs))}</Estado>
                      <p className="mt-0.5 whitespace-nowrap text-[12px] font-medium text-panel-warn">Falta {fmtGs(falta)}</p>
                    </div>
                  ) : sit === "atrasado" ? (
                    <Estado tono="rojo">Atrasado</Estado>
                  ) : sit === "pendiente" ? (
                    <Estado tono="aviso">Pendiente</Estado>
                  ) : (
                    <Estado>Sin generar</Estado>
                  )}
                </td>
                <td className={td}>
                  <div className="flex items-center justify-end gap-1.5">
                    {waCobro && (
                      <a href={waCobro} target="_blank" rel="noreferrer" className={claseAccionGris} title="Mandar el cobro de lo que falta por WhatsApp">
                        <IconoWhatsapp className="h-3.5 w-3.5 text-[#1faa53]" /> Cobrar
                      </a>
                    )}
                    <LinkPanel href={conParams(BASE, actuales, { editar: a.id })} className={claseAccion}>
                      <Icono n="editar" className="h-3.5 w-3.5" /> Editar
                    </LinkPanel>
                    <BotonActivo key={`${a.id}-${a.activo}`} id={a.id} activo={a.activo} />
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
