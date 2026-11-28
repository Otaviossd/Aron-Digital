import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import Icono, { IconoWhatsapp, type NombreIcono } from "@/components/panel/Icono";
import { AvisoSql, Barra, Encabezado, Estado, Kpi, LinkBoton, LinkVer, Tarjeta, TituloBloque, Vacio } from "@/components/panel/ui";
import { fmtUsd, type ResumenAdmin } from "@/lib/admin";
import { EVENTO } from "@/lib/config";
import { cargarFinanzas } from "@/lib/finanzas-server";
import {
  diasHasta,
  fmtFecha,
  fmtGs,
  fmtNum,
  fmtPct,
  fmtPeriodo,
  hoyPY,
  mensajeCobro,
  periodoActual,
  sesionPanel,
  uno,
  waLink,
  type FunilPagina,
  type Grupo,
  type ResumenAcademia,
  type ResumenEvento,
} from "@/lib/panel";

type Atrasado = { id: string; periodo: string; valor: number; vence_at: string; alumno: { name: string; phone: string | null } | { name: string; phone: string | null }[] };

export default function VisionGeneralPage() {
  return (
    <Suspense fallback={<div className="h-96" />}>
      <Contenido />
    </Suspense>
  );
}

async function Contenido() {
  const s = await sesionPanel();
  if (!s) redirect("/equipo");
  const { supabase } = s;
  const hoy = hoyPY();
  const en7 = new Date(new Date(`${hoy}T12:00:00`).getTime() + 7 * 86400000).toISOString().slice(0, 10);

  const [{ data: acaD }, { data: gruposD }, { data: evtD }, { data: funD }, { data: cursoD }, fin30, { data: atrasadosD }, { count: vencenSemana }] = await Promise.all([
    supabase.rpc("admin_academia_resumen"),
    supabase.rpc("admin_academia_turmas"),
    supabase.rpc("admin_evento", { p_evento: EVENTO.slug }),
    supabase.rpc("admin_pagina_funil", { p_path: "/clase-gratis" }),
    supabase.rpc("admin_resumen"),
    cargarFinanzas(supabase, 30),
    supabase
      .from("academia_cobros")
      .select("id, periodo, valor, vence_at, alumno:academia_alumnos!inner(name, phone, activo)")
      .is("pagado_at", null)
      .lt("vence_at", hoy)
      .eq("alumno.activo", true)
      .order("vence_at")
      .limit(6),
    supabase.from("academia_cobros").select("id", { count: "exact", head: true }).is("pagado_at", null).gte("vence_at", hoy).lte("vence_at", en7),
  ]);

  const aca = (acaD ?? null) as ResumenAcademia | null;
  const grupos = ((gruposD ?? []) as Grupo[]).filter((g) => g.activo);
  const evt = (evtD ?? null) as ResumenEvento | null;
  const fun = (funD ?? null) as FunilPagina | null;
  const curso = (cursoD ?? null) as ResumenAdmin | null;
  const atrasados = (atrasadosD ?? []) as Atrasado[];
  const mes = fmtPeriodo(periodoActual(), true);
  const diasEvento = diasHasta(EVENTO.fecha);

  const sinGrupo = aca ? Math.max(0, aca.activos - grupos.reduce((t, g) => t + g.alumnos_activos, 0)) : 0;
  const faltanGenerar = aca ? Math.max(0, aca.activos - aca.cobros_generados) : 0;

  const tareas: { icono: NombreIcono; texto: string; detalle: string; href: string; tono: "rojo" | "aviso" | "info" }[] = [];
  if (aca?.atrasados_total)
    tareas.push({ icono: "alerta", texto: `${aca.atrasados_total} cobros atrasados`, detalle: `${fmtGs(aca.deuda_total)} sin cobrar · mandá el recordatorio por WhatsApp`, href: "/panel/academia/financiero?estado=atrasado", tono: "rojo" });
  if (evt?.no_entraron)
    tareas.push({ icono: "mensaje", texto: `${evt.no_entraron} inscritos no entraron al grupo`, detalle: "Clase gratis · mandales el link del grupo", href: "/panel/captacion?filtro=faltan", tono: "aviso" });
  if (vencenSemana)
    tareas.push({ icono: "reloj", texto: `${vencenSemana} cobros vencen en los próximos 7 días`, detalle: "Avisá antes para que no se atrasen", href: "/panel/academia/financiero?estado=pendiente", tono: "info" });
  if (faltanGenerar > 0)
    tareas.push({ icono: "financiero", texto: `${faltanGenerar} alumnos sin cobro de ${mes}`, detalle: "Se generan solos cada hora, o generalos ahora desde Cobros", href: "/panel/academia/financiero", tono: "info" });
  if (sinGrupo > 0) tareas.push({ icono: "grupos", texto: `${sinGrupo} alumnos activos sin grupo`, detalle: "Asignales el grupo en que cursan", href: "/panel/academia?grupo=sin", tono: "aviso" });

  const tonoIcono = { rojo: "bg-panel-accent-soft text-panel-accent", aviso: "bg-panel-warn-soft text-panel-warn", info: "bg-panel-info-soft text-panel-info" };

  return (
    <>
      <Tarjeta className="mb-6">
        <Encabezado
          icono="inicio"
          titulo="Visión general"
          sub="Academia presencial, captación y curso online en un solo lugar"
          acciones={
            <>
              <LinkBoton href="/panel/academia/financiero?estado=sin-pagar" icono="check">
                Registrar pago
              </LinkBoton>
              <LinkBoton href="/panel/academia?nuevo=1" icono="mas" tipo="primario">
                Nuevo alumno
              </LinkBoton>
            </>
          }
        />
      </Tarjeta>

      {/* Academia presencial: lo principal */}
      <TituloBloque derecha={<LinkVer href="/panel/academia">Ver alumnos</LinkVer>}>Academia presencial</TituloBloque>
      {!aca ? (
        <div className="mb-8">
          <AvisoSql />
        </div>
      ) : (
        <div className="mb-8 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Kpi icono="alumnos" etiqueta="Alumnos activos" valor={aca.activos} nota={`+${aca.nuevos_30d} en 30 días · ${aca.de_clase_gratis} vinieron de la clase gratis`} href="/panel/academia" />
          <Kpi
            icono="check"
            tono="ok"
            etiqueta={`Cobrado en ${mes}`}
            valor={fmtGs(aca.cobrado_periodo)}
            progreso={aca.facturacion_esperada ? aca.cobrado_periodo / aca.facturacion_esperada : 0}
            nota={`${fmtPct(aca.cobrado_periodo, aca.facturacion_esperada)} de ${fmtGs(aca.facturacion_esperada)} esperados`}
            href="/panel/academia/financiero"
          />
          <Kpi
            icono="alerta"
            tono={aca.atrasados_total ? "rojo" : "neutro"}
            etiqueta="Deuda atrasada"
            valor={fmtGs(aca.deuda_total)}
            nota={`${aca.atrasados_total} cobros vencidos sin pagar`}
            href="/panel/academia/financiero?estado=atrasado"
          />
          <Kpi icono="grupos" etiqueta="Grupos activos" valor={grupos.length} nota={sinGrupo ? `${sinGrupo} alumnos sin grupo` : "Todos los alumnos tienen grupo"} tono={sinGrupo ? "aviso" : "neutro"} href="/panel/academia/grupos" />
        </div>
      )}

      <div className="mb-8 grid gap-5 lg:grid-cols-3">
        <Tarjeta className="p-5 lg:col-span-2">
          <TituloBloque derecha={<span className="text-[12px] text-panel-faint">{tareas.length ? `${tareas.length} pendientes` : "Todo en orden"}</span>}>Para hacer</TituloBloque>
          {tareas.length === 0 ? (
            <Vacio icono="check">Nada pendiente: sin atrasos, todos en su grupo y los cobros del mes generados.</Vacio>
          ) : (
            <ul className="space-y-2">
              {tareas.map((t) => (
                <li key={t.texto}>
                  <Link href={t.href} className="flex items-center gap-3 rounded-xl border border-panel-line px-3.5 py-3 transition hover:border-panel-line-strong hover:bg-panel-surface/60">
                    <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${tonoIcono[t.tono]}`}>
                      <Icono n={t.icono} className="h-4 w-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[13.5px] font-semibold">{t.texto}</span>
                      <span className="block truncate text-[12px] text-panel-faint">{t.detalle}</span>
                    </span>
                    <Icono n="derecha" className="h-4 w-4 text-panel-faint" />
                  </Link>
                </li>
              ))}
            </ul>
          )}

          {atrasados.length > 0 && (
            <div className="mt-5 border-t border-panel-line pt-4">
              <p className="mb-2 text-[12px] font-semibold uppercase tracking-wider text-panel-ink">Atrasados más viejos</p>
              <ul className="divide-y divide-panel-line text-[13px]">
                {atrasados.map((c) => {
                  const a = uno(c.alumno);
                  const wa = a ? waLink(a.phone, mensajeCobro({ nombre: a.name, periodo: c.periodo, valor: Number(c.valor), vence_at: c.vence_at })) : null;
                  return (
                    <li key={c.id} className="flex items-center justify-between gap-3 py-2.5">
                      <div className="min-w-0">
                        <p className="truncate font-medium">{a?.name}</p>
                        <p className="text-[12px] text-panel-faint">
                          {fmtPeriodo(c.periodo)} · venció el {fmtFecha(c.vence_at)} (hace {-diasHasta(c.vence_at)} días)
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <span className="font-semibold tabular-nums">{fmtGs(c.valor)}</span>
                        {wa && (
                          <a href={wa} target="_blank" rel="noreferrer" aria-label={`Recordar a ${a?.name} por WhatsApp`} className="flex h-7 w-7 items-center justify-center rounded-full border border-panel-line-strong text-[#1faa53] transition hover:bg-panel-surface">
                            <IconoWhatsapp className="h-3.5 w-3.5" />
                          </a>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </Tarjeta>

        <Tarjeta className="flex flex-col self-start p-5">
          <TituloBloque derecha={<LinkVer href="/panel/captacion">Ver</LinkVer>}>Clase gratis</TituloBloque>
          <p className="-mt-1 mb-4 text-[12.5px] text-panel-faint">
            {EVENTO.fechaTexto} · {EVENTO.horaTexto} · {EVENTO.lugar}
          </p>
          {!evt ? (
            <AvisoSql />
          ) : (
            <>
              <div className="flex items-end justify-between gap-3">
                <div>
                  <p className="text-[34px] font-semibold leading-none tracking-tight tabular-nums text-panel-accent">{evt.inscritos}</p>
                  <p className="mt-1 text-[12.5px] text-panel-muted">inscritos de {EVENTO.metaInscritos}</p>
                </div>
                <Estado tono="info">{diasEvento > 0 ? `Faltan ${diasEvento} días` : diasEvento === 0 ? "Es hoy" : "Ya pasó"}</Estado>
              </div>
              <Barra valor={evt.inscritos / EVENTO.metaInscritos} className="mt-3" />
              <dl className="mt-5 space-y-2.5 text-[13px]">
                {[
                  ["Visitaron la página", fmtNum(fun?.visitantes), ""],
                  ["Se inscribieron", fmtNum(evt.inscritos), fmtPct(evt.inscritos, fun?.visitantes ?? 0)],
                  ["Entraron al grupo", fmtNum(evt.entraron_whatsapp), fmtPct(evt.entraron_whatsapp, evt.inscritos)],
                  ["Faltan entrar", fmtNum(evt.no_entraron), ""],
                  ["Inscritos hoy", fmtNum(evt.hoy), ""],
                ].map(([t, v, p]) => (
                  <div key={t} className="flex items-center justify-between gap-2 border-b border-panel-line pb-2.5 last:border-0 last:pb-0">
                    <dt className="text-panel-muted">{t}</dt>
                    <dd className="font-semibold tabular-nums">
                      {v}
                      {p && <span className="ml-1.5 text-[12px] font-normal text-panel-faint">{p}</span>}
                    </dd>
                  </div>
                ))}
              </dl>
            </>
          )}
        </Tarjeta>
      </div>

      <TituloBloque derecha={<LinkVer href="/panel/academia/grupos">Ver grupos</LinkVer>}>Grupos activos</TituloBloque>
      <Tarjeta className="mb-8 overflow-hidden">
        {grupos.length === 0 ? (
          <div className="p-5">
            <Vacio icono="grupos">Todavía no hay grupos. Crealos en Academia presencial → Grupos.</Vacio>
          </div>
        ) : (
          <div className="grid divide-y divide-panel-line sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-3">
            {grupos.slice(0, 6).map((g) => (
              <Link key={g.id} href={`/panel/academia?grupo=${g.id}`} className="block p-4 transition hover:bg-panel-surface/60 sm:border-b sm:border-r sm:border-panel-line">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-[14px] font-semibold">{g.nome}</p>
                    <p className="truncate text-[12px] text-panel-faint">{g.horario || (g.data_inicio ? `Desde el ${fmtFecha(g.data_inicio)}` : "Sin horario")}</p>
                  </div>
                  <span className="shrink-0 rounded-full bg-panel-surface px-2 py-0.5 text-[12px] font-semibold tabular-nums ring-1 ring-panel-line">{g.alumnos_activos}</span>
                </div>
                <Barra valor={Number(g.facturacion_esperada) ? Number(g.cobrado_periodo) / Number(g.facturacion_esperada) : 0} tono="ok" className="mt-3" />
                <p className="mt-1.5 text-[12px] text-panel-faint">
                  {fmtGs(g.cobrado_periodo)} de {fmtGs(g.facturacion_esperada)}
                  {g.atrasados > 0 && <span className="text-panel-accent"> · {g.atrasados} atrasados</span>}
                </p>
              </Link>
            ))}
          </div>
        )}
      </Tarjeta>

      <TituloBloque derecha={<LinkVer href="/panel/curso-online">Ver curso online</LinkVer>}>Curso online</TituloBloque>
      {!curso ? (
        <Vacio>No pudimos leer los números del curso online.</Vacio>
      ) : (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Kpi icono="alumnos" etiqueta="Alumnos con acceso" valor={curso.activos} nota={`${curso.activos_trial} de US$1`} href="/panel/curso-online" />
          <Kpi icono="tendencia" tono="rojo" etiqueta="Ventas en 7 días" valor={curso.compras_7d} nota={`${curso.compras} en total`} />
          <Kpi icono="financiero" tono="ok" etiqueta="Facturación 30 días" valor={fmtUsd(fin30.f.neto)} nota="Neto de Hotmart" />
          <Kpi icono="ojo" tono="info" etiqueta="Viendo esta semana" valor={curso.viendo_7d} nota={`${curso.viendo_24h} en las últimas 24 h`} />
        </div>
      )}
    </>
  );
}
