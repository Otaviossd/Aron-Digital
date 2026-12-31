import { Suspense } from "react";
import { redirect } from "next/navigation";
import { BotonGenerarCobros, PagoCobro } from "@/components/panel/AccionesAcademia";
import { BotonImprimir } from "@/components/panel/Cliente";
import Icono, { IconoWhatsapp } from "@/components/panel/Icono";
import {
  AvisoOk,
  AvisoSql,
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
  TituloBloque,
  Vacio,
  claseAccionGris,
  claseCampo,
  td,
} from "@/components/panel/ui";
import {
  ETIQUETA_ROL,
  conParams,
  diasHasta,
  fmtFecha,
  fmtFechaHora,
  fmtGs,
  fmtPct,
  fmtPeriodo,
  hoyPY,
  leerParams,
  limpiarBusqueda,
  mensajeCobro,
  periodoActual,
  sesionPanel,
  uno,
  waLink,
  type Grupo,
  type Params,
  type ResumenAcademia,
} from "@/lib/panel";

export const metadata = { title: "Cobros y finanzas" };

const BASE = "/panel/academia/financiero";

type PorMes = { periodo: string; facturado: number; cobrado: number; pendiente: number; atrasados: number };
type Financiero = {
  totales: { facturado_total: number; cobrado_total: number; pendiente_total: number; atrasado_total: number };
  por_mes: PorMes[];
  por_turma: { turma_id: string; turma_nome: string | null; cobrado_total: number; pendiente_total: number; atrasados: number }[];
  por_metodo: { metodo: string; total: number; cantidad: number }[];
};
type AlumnoCobro = { id: string; name: string; phone: string | null; turma_id: string | null };
type Cobro = { id: string; periodo: string; valor: number; pagado_gs: number; vence_at: string; pagado_at: string | null; pago_metodo: string | null; alumno: AlumnoCobro | AlumnoCobro[] };

export default function FinancieroPage(props: PageProps<"/panel/academia/financiero">) {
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

  const hoy = hoyPY();
  const actual = periodoActual();
  const grupoUuid0 = sp.grupo && sp.grupo !== "sin" ? sp.grupo : undefined;
  const finP = supabase.rpc("admin_academia_financeiro", grupoUuid0 ? { p_turma_id: grupoUuid0 } : {});
  // Por defecto, el mes actual; si este mes no tiene cobros (las clases todavía no empezaron), el próximo que tenga.
  // Los atrasados y las señas se miran de todos los meses (la deuda vieja también cuenta).
  let mes = sp.mes ?? (sp.estado === "atrasado" || sp.estado === "sena" ? "todos" : actual);
  if (!sp.mes && mes === actual) {
    const { data: f0 } = await finP;
    const periodos = ((f0 as Financiero | null)?.por_mes ?? []).map((m) => m.periodo);
    if (!periodos.includes(actual)) mes = periodos.filter((p) => p > actual).sort()[0] ?? actual;
  }
  const q = limpiarBusqueda(sp.q);
  const grupoUuid = sp.grupo && sp.grupo !== "sin" ? sp.grupo : undefined;

  let consulta = supabase
    .from("academia_cobros")
    .select("id, periodo, valor, pagado_gs, vence_at, pagado_at, pago_metodo, alumno:academia_alumnos!inner(id, name, phone, turma_id)")
    .order("vence_at", { ascending: sp.estado !== "pagado" })
    .limit(800);
  if (mes !== "todos") consulta = consulta.eq("periodo", mes);
  if (sp.estado === "pagado") consulta = consulta.not("pagado_at", "is", null);
  if (sp.estado === "pendiente") consulta = consulta.is("pagado_at", null).gte("vence_at", hoy);
  if (sp.estado === "atrasado") consulta = consulta.is("pagado_at", null).lt("vence_at", hoy);
  if (sp.estado === "sin-pagar") consulta = consulta.is("pagado_at", null);
  if (sp.estado === "sena") consulta = consulta.is("pagado_at", null).gt("pagado_gs", 0);
  if (sp.grupo === "sin") consulta = consulta.is("alumno.turma_id", null);
  else if (grupoUuid) consulta = consulta.eq("alumno.turma_id", grupoUuid);
  if (q) consulta = consulta.ilike("alumno.name", `%${q}%`);

  const [{ data: cobrosD, error }, { data: finD }, { data: resD }, { data: gruposD }] = await Promise.all([
    consulta,
    finP,
    supabase.rpc("admin_academia_resumen", grupoUuid ? { p_turma_id: grupoUuid } : {}),
    supabase.rpc("admin_academia_turmas"),
  ]);
  const fin = (finD ?? null) as Financiero | null;
  if (error || !fin) {
    return (
      <Tarjeta className="p-6">
        <AvisoSql />
      </Tarjeta>
    );
  }

  const res = (resD ?? null) as ResumenAcademia | null;
  const grupos = (gruposD ?? []) as Grupo[];
  const nombreGrupo = new Map(grupos.map((g) => [g.id, g.nome]));
  const cobros = (cobrosD ?? []) as Cobro[];

  const meses = [...new Set([actual, ...fin.por_mes.map((m) => m.periodo)])].sort().reverse().slice(0, 12);
  const delMes = mes === "todos" ? null : fin.por_mes.find((m) => m.periodo === mes);
  const facturado = delMes ? delMes.facturado : mes === "todos" ? fin.totales.facturado_total : 0;
  const cobrado = delMes ? delMes.cobrado : mes === "todos" ? fin.totales.cobrado_total : 0;
  const pendiente = delMes ? delMes.pendiente : mes === "todos" ? fin.totales.pendiente_total : 0;
  const etiquetaMes = mes === "todos" ? "todos los meses" : fmtPeriodo(mes).toLowerCase();

  const actuales: Params = { mes: sp.mes, grupo: sp.grupo, estado: sp.estado, q: sp.q };
  const hayFiltros = Boolean(sp.mes || sp.grupo || sp.estado || sp.q);

  const sumaLista = cobros.reduce((t, c) => t + Number(c.valor), 0);
  const sumaCobrada = cobros.reduce((t, c) => t + Number(c.pagado_gs ?? 0), 0);
  const maxMes = Math.max(1, ...fin.por_mes.map((m) => Number(m.facturado)));
  const totalMetodos = fin.por_metodo.reduce((t, m) => t + Number(m.total), 0);

  return (
    <>
      <AvisoOk texto={sp.ok} />
      {sp.error && (
        <p className="mb-4 flex items-center gap-2 rounded-xl bg-panel-accent-soft px-4 py-3 text-[13px] font-medium text-panel-accent">
          <Icono n="alerta" className="h-4 w-4" /> {sp.error}
        </p>
      )}

      <Chips
        className="mb-5"
        items={[
          { href: conParams(BASE, actuales, { mes: "todos" }), label: "Todos los meses", icono: "calendario", activo: mes === "todos" },
          ...meses.map((p) => ({ href: conParams(BASE, actuales, { mes: p }), label: fmtPeriodo(p, true), activo: mes === p })),
        ]}
      />

      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-5">
        <Kpi
          icono="check"
          tono="ok"
          etiqueta={`Cobrado · ${etiquetaMes}`}
          valor={fmtGs(cobrado)}
          progreso={facturado ? cobrado / facturado : 0}
          nota={facturado ? `${fmtPct(cobrado, facturado)} de ${fmtGs(facturado)}` : "Sin cobros generados"}
        />
        <Kpi icono="reloj" tono="aviso" etiqueta={`Por cobrar · ${etiquetaMes}`} valor={fmtGs(pendiente)} nota="Pendiente de pago (vencido o no)" href={conParams(BASE, actuales, { estado: "sin-pagar" })} />
        <Kpi
          icono="alerta"
          tono={res?.atrasados_total ? "rojo" : "neutro"}
          etiqueta="Deuda atrasada"
          valor={fmtGs(res?.deuda_total)}
          nota={`${res?.atrasados_total ?? 0} cobros vencidos sin pagar (todos los meses)`}
          href={conParams(BASE, { grupo: sp.grupo }, { estado: "atrasado", mes: "todos" })}
        />
        <Kpi
          icono="reloj"
          tono={res?.con_saldo ? "aviso" : "neutro"}
          etiqueta="Pagaron solo seña"
          valor={res?.con_saldo ?? 0}
          nota={res?.con_saldo ? `Falta cobrarles ${fmtGs(res.saldo_total)}` : "Nadie debe resto"}
          href={conParams(BASE, { grupo: sp.grupo }, { estado: "sena", mes: "todos" })}
        />
        <Kpi icono="tendencia" etiqueta="Cobrado histórico" valor={fmtGs(fin.totales.cobrado_total)} nota={`Facturado en total: ${fmtGs(fin.totales.facturado_total)}`} />
      </div>

      <Tarjeta>
        <Encabezado
          icono="financiero"
          titulo="Cobros y pagos"
          sub={`Academia presencial · ${mes === "todos" ? "Todos los meses" : fmtPeriodo(mes)}`}
          rol={`${ETIQUETA_ROL[s.rol]} (podés registrar pagos)`}
          acciones={
            <>
              <BotonGenerarCobros etiqueta={`Generar cobros de ${fmtPeriodo(actual, true)}`} />
              <BotonImprimir />
              <LinkBoton href={conParams("/panel/exportar", { ...actuales, mes, tipo: "cobros" }, {})} icono="descargar" tipo="primario" externo>
                Exportar CSV
              </LinkBoton>
            </>
          }
        />

        <Filtros limpiarHref={BASE} hayFiltros={hayFiltros}>
          <Campo etiqueta="Buscar alumno">
            <CampoBuscar valor={sp.q} placeholder="Nombre del alumno" />
          </Campo>
          <Campo etiqueta="Mes">
            <select name="mes" defaultValue={mes} className={claseCampo}>
              <option value="todos">Todos los meses</option>
              {meses.map((p) => (
                <option key={p} value={p}>
                  {fmtPeriodo(p)}
                </option>
              ))}
            </select>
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
            <select name="estado" defaultValue={sp.estado ?? ""} className={claseCampo}>
              <option value="">Todos</option>
              <option value="pagado">Pagados</option>
              <option value="sin-pagar">Sin pagar (todo lo que falta)</option>
              <option value="sena">Pagaron solo seña</option>
              <option value="pendiente">Pendientes (no vencidos)</option>
              <option value="atrasado">Atrasados</option>
            </select>
          </Campo>
        </Filtros>

        <TablaPanel
          titulo={sp.estado === "atrasado" ? "Cobros atrasados" : sp.estado === "pagado" ? "Pagos recibidos" : sp.estado === "sena" ? "Pagaron solo seña" : "Cobros"}
          cuenta={cobros.length}
          cabeceras={["Alumno", "Grupo", "Mes", { t: "Valor", derecha: true }, "Vence", "Estado", "Último pago", { t: "Registrar pago", derecha: true }]}
          vacio={
            cobros.length === 0 ? (
              <Vacio icono="financiero">
                {hayFiltros
                  ? "Ningún cobro con estos filtros."
                  : `Todavía no hay cobros de ${etiquetaMes}. Se generan solos cada hora; si recién cargaste alumnos, usá “Generar cobros”.`}
              </Vacio>
            ) : undefined
          }
          pie={
            cobros.length > 0 ? (
              <span className="text-[12.5px]">
                En esta lista: <strong className="font-semibold text-panel-ink">{fmtGs(sumaLista)}</strong> · cobrado{" "}
                <strong className="font-semibold text-panel-ok">{fmtGs(sumaCobrada)}</strong> · falta{" "}
                <strong className="font-semibold text-panel-warn">{fmtGs(sumaLista - sumaCobrada)}</strong>
              </span>
            ) : undefined
          }
        >
          {cobros.map((c) => {
            const a = uno(c.alumno);
            const atrasado = !c.pagado_at && c.vence_at < hoy;
            const dias = diasHasta(c.vence_at);
            const pagado = Number(c.pagado_gs ?? 0);
            const falta = c.pagado_at ? 0 : Number(c.valor) - pagado;
            const wa = a && !c.pagado_at ? waLink(a.phone, mensajeCobro({ nombre: a.name, periodo: c.periodo, valor: Number(c.valor), vence_at: c.vence_at, pagado })) : null;
            return (
              <tr key={c.id}>
                <td className={td}>
                  <p className="font-semibold">{a?.name ?? "—"}</p>
                  <p className="text-[12px] text-panel-faint">{a?.phone ?? "Sin WhatsApp"}</p>
                </td>
                <td className={`${td} whitespace-nowrap text-panel-muted`}>{a?.turma_id ? (nombreGrupo.get(a.turma_id) ?? "—") : "Sin grupo"}</td>
                <td className={`${td} whitespace-nowrap text-panel-muted`}>{fmtPeriodo(c.periodo, true)}</td>
                <td className={`${td} whitespace-nowrap text-right tabular-nums`}>
                  <p className="font-semibold">{fmtGs(c.valor)}</p>
                  {falta > 0 && pagado > 0 && <p className="text-[12px] font-medium text-panel-warn">Falta {fmtGs(falta)}</p>}
                </td>
                <td className={`${td} whitespace-nowrap`}>
                  <p>{fmtFecha(c.vence_at)}</p>
                  {!c.pagado_at && (
                    <p className={`text-[12px] ${atrasado ? "text-panel-accent" : "text-panel-faint"}`}>
                      {dias === 0 ? "Vence hoy" : dias > 0 ? `En ${dias} días` : `Hace ${-dias} días`}
                    </p>
                  )}
                </td>
                <td className={td}>
                  {c.pagado_at ? (
                    <Estado tono="ok">Pagado</Estado>
                  ) : pagado > 0 ? (
                    <Estado tono={atrasado ? "rojo" : "aviso"}>Seña {fmtGs(pagado)}</Estado>
                  ) : atrasado ? (
                    <Estado tono="rojo">Atrasado</Estado>
                  ) : (
                    <Estado tono="aviso">Pendiente</Estado>
                  )}
                </td>
                <td className={`${td} whitespace-nowrap text-panel-muted`}>
                  {c.pagado_at || pagado > 0 ? (
                    <>
                      <p>{c.pagado_at ? fmtFechaHora(c.pagado_at) : "Seña"}</p>
                      <p className="text-[12px] text-panel-faint">{c.pago_metodo || "Sin método"}</p>
                    </>
                  ) : (
                    <span className="text-panel-faint">—</span>
                  )}
                </td>
                <td className={td}>
                  <div className="flex items-center justify-end gap-1.5">
                    {wa && (
                      <a href={wa} target="_blank" rel="noreferrer" className={claseAccionGris} title="Mandar el cobro por WhatsApp (incluye lo que falta si pagó seña)">
                        <IconoWhatsapp className="h-3.5 w-3.5 text-[#1faa53]" /> Cobrar
                      </a>
                    )}
                    <PagoCobro key={`${c.id}-${pagado}-${c.pagado_at ?? ""}`} cobroId={c.id} valor={Number(c.valor)} pagado={c.pagado_at ? Number(c.valor) : pagado} compacto />
                  </div>
                </td>
              </tr>
            );
          })}
        </TablaPanel>
      </Tarjeta>

      <div className="mt-6 grid gap-5 lg:grid-cols-3">
        <Tarjeta className="p-5">
          <TituloBloque>Últimos meses</TituloBloque>
          {fin.por_mes.length === 0 ? (
            <Vacio>Sin cobros todavía.</Vacio>
          ) : (
            <ul className="space-y-3.5">
              {fin.por_mes.slice(0, 6).map((m) => (
                <li key={m.periodo}>
                  <div className="mb-1 flex items-baseline justify-between gap-2 text-[12.5px]">
                    <span className="font-medium">{fmtPeriodo(m.periodo)}</span>
                    <span className="tabular-nums text-panel-muted">
                      <span className="font-semibold text-panel-ok">{fmtGs(m.cobrado)}</span> / {fmtGs(m.facturado)}
                    </span>
                  </div>
                  <div className="flex h-2 overflow-hidden rounded-full bg-panel-line" style={{ width: `${(Number(m.facturado) / maxMes) * 100}%` }}>
                    <div className="h-full bg-panel-ok" style={{ width: `${Number(m.facturado) ? (Number(m.cobrado) / Number(m.facturado)) * 100 : 0}%` }} />
                    <div className="h-full bg-panel-warn/70" style={{ width: `${Number(m.facturado) ? (Number(m.pendiente) / Number(m.facturado)) * 100 : 0}%` }} />
                  </div>
                  {m.atrasados > 0 && <p className="mt-1 text-[11.5px] text-panel-accent">{m.atrasados} atrasados</p>}
                </li>
              ))}
            </ul>
          )}
          <p className="mt-4 flex items-center gap-3 text-[11.5px] text-panel-faint">
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-panel-ok" /> Cobrado
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-panel-warn/70" /> Falta cobrar
            </span>
          </p>
        </Tarjeta>

        <Tarjeta className="p-5">
          <TituloBloque>Por grupo</TituloBloque>
          {fin.por_turma.length === 0 ? (
            <Vacio>Sin grupos creados.</Vacio>
          ) : (
            <ul className="divide-y divide-panel-line text-[13px]">
              {fin.por_turma.map((t) => (
                <li key={t.turma_id} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    <p className="truncate font-medium">{t.turma_nome ?? "—"}</p>
                    <p className="text-[12px] text-panel-faint">
                      Falta {fmtGs(t.pendiente_total)}
                      {t.atrasados > 0 && <span className="text-panel-accent"> · {t.atrasados} atrasados</span>}
                    </p>
                  </div>
                  <span className="whitespace-nowrap font-semibold tabular-nums text-panel-ok">{fmtGs(t.cobrado_total)}</span>
                </li>
              ))}
            </ul>
          )}
        </Tarjeta>

        <Tarjeta className="p-5">
          <TituloBloque>Por método de pago</TituloBloque>
          {fin.por_metodo.length === 0 ? (
            <Vacio>Todavía no hay pagos registrados.</Vacio>
          ) : (
            <ul className="space-y-3 text-[13px]">
              {fin.por_metodo.map((m) => (
                <li key={m.metodo}>
                  <div className="mb-1 flex justify-between gap-2">
                    <span className="font-medium">
                      {m.metodo} <span className="font-normal text-panel-faint">· {m.cantidad}</span>
                    </span>
                    <span className="tabular-nums">{fmtGs(m.total)}</span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-panel-line">
                    <div className="h-full rounded-full bg-panel-ink" style={{ width: `${totalMetodos ? (Number(m.total) / totalMetodos) * 100 : 0}%` }} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Tarjeta>
      </div>
    </>
  );
}
