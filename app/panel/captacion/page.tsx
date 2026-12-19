import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { marcarEntroGrupo } from "@/app/panel/acciones";
import { BotonCopiar } from "@/components/panel/Cliente";
import Icono, { IconoWhatsapp } from "@/components/panel/Icono";
import { AvisoSql, Barra, Chips, Encabezado, Estado, Filtros, Campo, CampoBuscar, LinkBoton, TablaPanel, Tarjeta, TituloBloque, Vacio, claseAccion, claseAccionGris, td } from "@/components/panel/ui";
import { EVENTO } from "@/lib/config";
import { cargarExcluidos, enLista } from "@/lib/excluidos";
import {
  conParams,
  diasHasta,
  fmtFecha,
  fmtFechaHora,
  fmtNum,
  fmtPct,
  leerParams,
  limpiarBusqueda,
  mensajeInvitacionGrupo,
  sesionPanel,
  waLink,
  type FunilPagina,
  type Params,
  type ResumenEvento,
} from "@/lib/panel";

export const metadata = { title: "Clase gratis" };

const BASE = "/panel/captacion";
const PAGINA = "/clase-gratis";

type Inscrito = { id: string; name: string; email: string; phone: string; created_at: string; whatsapp_click_at: string | null; grupo?: number | null };

export default function CaptacionPage(props: PageProps<"/panel/captacion">) {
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

  const q = limpiarBusqueda(sp.q);
  const excluidos = await cargarExcluidos(supabase);

  // "grupo" (1 = grupo lleno, 2 = grupo nuevo) existe solo si ya se corrió supabase/grupos-clase.sql: si falta, se consulta sin esa columna.
  const armar = (cols: string, usarGrupo: boolean) => {
    let c = supabase
      .from("inscripciones_evento")
      .select(cols)
      .eq("evento", EVENTO.slug)
      .not("email", "in", enLista(excluidos))
      .order("created_at", { ascending: false })
      .limit(2000);
    if (sp.filtro === "entraron") c = c.not("whatsapp_click_at", "is", null);
    if (sp.filtro === "faltan") c = c.is("whatsapp_click_at", null);
    if (usarGrupo && (sp.grupo === "1" || sp.grupo === "2" || sp.grupo === "3")) c = c.eq("grupo", Number(sp.grupo));
    if (q) c = c.or(`name.ilike.%${q}%,email.ilike.%${q}%,phone.ilike.%${q}%`);
    return c;
  };
  const conGrupo = await armar("id, name, email, phone, created_at, whatsapp_click_at, grupo", true);
  const hayGrupos = !conGrupo.error;
  const consulta = hayGrupos ? conGrupo : await armar("id, name, email, phone, created_at, whatsapp_click_at", false);

  const { data: insD, error } = consulta;
  // Resumen por grupo (sin filtros): cuántos hay inscritos, cuántos ya entraron y cuántos faltan.
  const resumen = { 1: { t: 0, e: 0 }, 2: { t: 0, e: 0 }, 3: { t: 0, e: 0 } } as Record<number, { t: number; e: number }>;
  if (hayGrupos) {
    const { data: todos } = await supabase
      .from("inscripciones_evento")
      .select("grupo, whatsapp_click_at")
      .eq("evento", EVENTO.slug)
      .not("email", "in", enLista(excluidos))
      .limit(5000);
    for (const r of (todos ?? []) as { grupo: number | null; whatsapp_click_at: string | null }[]) {
      const g = r.grupo === 1 ? 1 : r.grupo === 3 ? 3 : 2;
      resumen[g].t++;
      if (r.whatsapp_click_at) resumen[g].e++;
    }
  }
  const [{ data: evtD }, { data: funD }, { data: alumnosD }] = await Promise.all([
    supabase.rpc("admin_evento", { p_evento: EVENTO.slug }),
    supabase.rpc("admin_pagina_funil", { p_path: PAGINA }),
    supabase.from("academia_alumnos").select("email, phone").limit(5000),
  ]);
  const evt = (evtD ?? null) as ResumenEvento | null;
  if (error || !evt) {
    return (
      <Tarjeta className="p-6">
        <AvisoSql />
      </Tarjeta>
    );
  }

  const fun = (funD ?? null) as FunilPagina | null;
  const inscritos = (insD ?? []) as unknown as Inscrito[];
  const yaAlumnos = new Set<string>();
  for (const a of (alumnosD ?? []) as { email: string | null; phone: string | null }[]) {
    if (a.email) yaAlumnos.add(a.email.toLowerCase());
    if (a.phone) yaAlumnos.add(a.phone.replace(/\D/g, ""));
  }
  const esAlumno = (i: Inscrito) => yaAlumnos.has(i.email.toLowerCase()) || yaAlumnos.has(i.phone.replace(/\D/g, ""));

  const visitantes = fun?.visitantes ?? 0;
  const faltanMeta = Math.max(0, EVENTO.metaInscritos - evt.inscritos);
  const dias = diasHasta(EVENTO.fecha);
  const actuales: Params = { filtro: sp.filtro, q: sp.q, grupo: sp.grupo };

  // Últimos 14 días: visitas a la página e inscripciones, lado a lado.
  const porDia = new Map<string, { v: number; i: number }>();
  for (const d of fun?.por_dia ?? []) porDia.set(d.dia, { v: d.visitantes, i: 0 });
  for (const d of evt.por_dia) porDia.set(d.dia, { v: porDia.get(d.dia)?.v ?? 0, i: d.inscritos });
  const dias14 = [...porDia.entries()].sort(([a], [b]) => (a < b ? -1 : 1)).slice(-14);
  const maxDia = Math.max(1, ...dias14.map(([, x]) => Math.max(x.v, x.i)));

  return (
    <>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <Chips items={[{ href: BASE, label: `Clase gratis · ${fmtFecha(EVENTO.fecha).slice(0, 5)}`, icono: "calendario", activo: true }]} />
        <span className="inline-flex h-8 items-center gap-1.5 rounded-full bg-panel-info-soft px-3 text-[12.5px] font-medium text-panel-info">
          <Icono n="reloj" className="h-3.5 w-3.5" />
          {dias > 1 ? `Faltan ${dias} días` : dias === 1 ? "Es mañana" : dias === 0 ? "Es hoy" : "Ya pasó"} · {EVENTO.fechaTexto} · {EVENTO.horaTexto}
        </span>
      </div>

      {/* Embudo: de la página de captura al grupo de WhatsApp */}
      <Tarjeta className="mb-5 p-5 sm:p-6">
        <TituloBloque derecha={<span className="text-[12px] text-panel-faint">Desde que se publicó la página</span>}>Embudo de la página de captura</TituloBloque>
        <div className="grid gap-3 md:grid-cols-[1fr_auto_1fr_auto_1fr]">
          <Paso icono="ojo" etiqueta="Visitaron la página" valor={visitantes} nota={`${fmtNum(fun?.vistas)} vistas en total · ${fmtNum(fun?.visitantes_hoy)} hoy`} />
          <Flecha pct={fmtPct(evt.inscritos, visitantes)} />
          <Paso icono="nuevoAlumno" etiqueta="Se inscribieron" valor={evt.inscritos} nota={`${evt.hoy} hoy · ${evt.ultimos_7d} en 7 días`} tono="rojo" />
          <Flecha pct={fmtPct(evt.entraron_whatsapp, evt.inscritos)} />
          <Paso icono="mensaje" etiqueta="Entraron al grupo" valor={evt.entraron_whatsapp} nota="Hicieron clic en “Entrar al grupo”" tono="ok" />
        </div>
        <div className="mt-5 grid gap-4 border-t border-panel-line pt-5 md:grid-cols-2">
          <div>
            <div className="mb-1.5 flex items-baseline justify-between text-[13px]">
              <span className="font-medium">Meta de {EVENTO.metaInscritos} inscritos</span>
              <span className="tabular-nums text-panel-muted">
                <strong className="font-semibold text-panel-ink">{evt.inscritos}</strong> · {fmtPct(evt.inscritos, EVENTO.metaInscritos)}
              </span>
            </div>
            <Barra valor={evt.inscritos / EVENTO.metaInscritos} />
            <p className="mt-1.5 text-[12px] text-panel-faint">
              {faltanMeta > 0
                ? `Faltan ${faltanMeta}${dias > 0 ? ` · unos ${Math.ceil(faltanMeta / dias)} por día para llegar` : ""}`
                : "¡Meta cumplida!"}
            </p>
          </div>
          <Link
            href={conParams(BASE, {}, { filtro: "faltan" })}
            className="flex items-center justify-between gap-3 rounded-xl border border-panel-warn/25 bg-panel-warn-soft px-4 py-3 transition hover:border-panel-warn/50"
          >
            <div>
              <p className="text-[13px] font-semibold text-panel-warn">{evt.no_entraron} se inscribieron pero no entraron al grupo</p>
              <p className="text-[12px] text-panel-warn/80">Mandales el link del grupo por WhatsApp desde la lista</p>
            </div>
            <Icono n="derecha" className="h-4 w-4 text-panel-warn" />
          </Link>
        </div>
      </Tarjeta>

      {hayGrupos && (
        <Tarjeta className="mb-5 p-5 sm:p-6">
          <TituloBloque>Inscritos por grupo de WhatsApp</TituloBloque>
          <div className="grid gap-3 sm:grid-cols-4">
            <Link href={conParams(BASE, { q: sp.q }, {})} className="rounded-xl border border-panel-line p-4 hover:border-panel-faint">
              <p className="text-[12px] font-medium text-panel-muted">Total inscritos</p>
              <p className="mt-1 text-2xl font-semibold tabular-nums">{resumen[1].t + resumen[2].t + resumen[3].t}</p>
              <p className="mt-1 text-[12px] text-panel-muted">
                Ya en un grupo: <strong className="text-panel-ink">{resumen[1].e + resumen[2].e + resumen[3].e}</strong> · Faltan entrar: <strong className="text-panel-ink">{resumen[1].t + resumen[2].t + resumen[3].t - resumen[1].e - resumen[2].e - resumen[3].e}</strong>
              </p>
            </Link>
            {[1, 2, 3].map((g) => (
              <Link key={g} href={conParams(BASE, { q: sp.q }, { grupo: String(g) })} className="rounded-xl border border-panel-line p-4 hover:border-panel-faint">
                <p className="text-[12px] font-medium text-panel-muted">Grupo {g}{g === 1 ? " (lleno)" : g === 3 ? " · sábado 19:30" : ""}</p>
                <p className="mt-1 text-2xl font-semibold tabular-nums">{resumen[g].t}</p>
                <p className="mt-1 text-[12px] text-panel-muted">
                  Entraron: <strong className="text-panel-ink">{resumen[g].e}</strong> · Faltan entrar: <strong className="text-panel-ink">{resumen[g].t - resumen[g].e}</strong>
                </p>
              </Link>
            ))}
          </div>
        </Tarjeta>
      )}

      <Tarjeta>
        <Encabezado
          icono="captacion"
          titulo="Inscritos"
          sub={`Clase gratis presencial · ${EVENTO.lugar}`}
          acciones={
            <>
              <LinkBoton href="/panel/captacion/sorteo" icono="captacion" tipo="primario">
                Sorteo
              </LinkBoton>
              <LinkBoton href={PAGINA} icono="pagina" externo>
                Ver página de captura
              </LinkBoton>
              <BotonCopiar texto={PAGINA} />
              <LinkBoton href={conParams("/panel/exportar", { ...actuales, tipo: "inscritos" }, {})} icono="descargar" tipo="primario" externo>
                Exportar CSV
              </LinkBoton>
            </>
          }
        />

        <div className="border-b border-panel-line px-5 pt-4 sm:px-6">
          <Chips
            items={[
              { href: conParams(BASE, actuales, { filtro: null }), label: "Todos", activo: !sp.filtro, cuenta: evt.inscritos },
              { href: conParams(BASE, actuales, { filtro: "entraron" }), label: "Entraron al grupo", activo: sp.filtro === "entraron", cuenta: evt.entraron_whatsapp },
              { href: conParams(BASE, actuales, { filtro: "faltan" }), label: "Faltan entrar", activo: sp.filtro === "faltan", cuenta: evt.no_entraron },
            ]}
          />
          {hayGrupos && (
            <div className="mt-2">
              <Chips
                items={[
                  { href: conParams(BASE, actuales, { grupo: null }), label: "Todos los grupos", activo: !sp.grupo },
                  { href: conParams(BASE, actuales, { grupo: "1" }), label: "Grupo 1 (lleno)", activo: sp.grupo === "1" },
                  { href: conParams(BASE, actuales, { grupo: "2" }), label: "Grupo 2", activo: sp.grupo === "2" },
                  { href: conParams(BASE, actuales, { grupo: "3" }), label: "Grupo 3 · sábado", activo: sp.grupo === "3" },
                ]}
              />
            </div>
          )}
        </div>
        <Filtros limpiarHref={conParams(BASE, { filtro: sp.filtro, grupo: sp.grupo }, {})} hayFiltros={Boolean(sp.q)} ocultos={{ filtro: sp.filtro, grupo: sp.grupo }}>
          <Campo etiqueta="Buscar" className="sm:col-span-2">
            <CampoBuscar valor={sp.q} placeholder="Nombre, email o WhatsApp" />
          </Campo>
        </Filtros>

        <TablaPanel
          titulo={sp.filtro === "faltan" ? "Faltan entrar al grupo" : sp.filtro === "entraron" ? "Entraron al grupo" : "Todos los inscritos"}
          cuenta={inscritos.length}
          cabeceras={["Nombre", "WhatsApp", "Email", "Se inscribió", "Grupo", { t: "Acciones", derecha: true }]}
          vacio={inscritos.length === 0 ? <Vacio icono="captacion">{sp.q || sp.filtro ? "Nadie con estos filtros." : "Todavía no se inscribió nadie."}</Vacio> : undefined}
        >
          {inscritos.map((i) => {
            const wa = waLink(i.phone, i.whatsapp_click_at ? undefined : mensajeInvitacionGrupo(i.name, i.grupo ?? 2));
            const alumno = esAlumno(i);
            return (
              <tr key={i.id}>
                <td className={`${td} font-semibold`}>{i.name}</td>
                <td className={`${td} whitespace-nowrap text-panel-muted`}>{i.phone}</td>
                <td className={`${td} text-panel-muted`}>{i.email}</td>
                <td className={`${td} whitespace-nowrap text-panel-muted`}>{fmtFechaHora(i.created_at)}</td>
                <td className={td}>{i.whatsapp_click_at ? <Estado tono="ok">Entró{hayGrupos && i.grupo ? ` · G${i.grupo}` : ""}</Estado> : <Estado tono="aviso">Falta entrar{hayGrupos && i.grupo ? ` · G${i.grupo}` : ""}</Estado>}</td>
                <td className={td}>
                  <div className="flex items-center justify-end gap-1.5">
                    {wa && (
                      <a href={wa} target="_blank" rel="noreferrer" className={claseAccionGris}>
                        <IconoWhatsapp className="h-3.5 w-3.5 text-[#1faa53]" /> {i.whatsapp_click_at ? "Escribir" : "Invitar al grupo"}
                      </a>
                    )}
                    {!i.whatsapp_click_at && (
                      <form action={marcarEntroGrupo}>
                        <input type="hidden" name="id" value={i.id} />
                        <input type="hidden" name="volver" value={conParams(BASE, actuales, {})} />
                        <button type="submit" className={claseAccionGris}>
                          <Icono n="check" className="h-3.5 w-3.5 text-[#1faa53]" /> Ya entró
                        </button>
                      </form>
                    )}
                    {alumno ? (
                      <Estado tono="info">Ya es alumno</Estado>
                    ) : (
                      <Link href={conParams("/panel/academia", {}, { nuevo: "1", nombre: i.name, tel: i.phone, email: i.email, de: "Clase gratis" })} className={claseAccion}>
                        <Icono n="nuevoAlumno" className="h-3.5 w-3.5" /> Pasar a alumno
                      </Link>
                    )}
                  </div>
                </td>
              </tr>
            );
          })}
        </TablaPanel>
      </Tarjeta>

      <div className="mt-6 grid gap-5 lg:grid-cols-2">
        <Tarjeta className="p-5">
          <TituloBloque derecha={<span className="text-[12px] text-panel-faint">utm_source o sitio que mandó la visita</span>}>De dónde vienen</TituloBloque>
          {!fun || fun.origenes.length === 0 ? (
            <Vacio>Todavía no hay visitas registradas en la página.</Vacio>
          ) : (
            <table className="w-full text-[13px]">
              <thead>
                <tr className="border-b border-panel-line text-left text-[11px] font-semibold uppercase tracking-wider text-panel-faint">
                  <th className="py-2 pr-2">Origen</th>
                  <th className="py-2 pr-2 text-right">Visitas</th>
                  <th className="py-2 pr-2 text-right">Inscritos</th>
                  <th className="py-2 text-right">Conversión</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-panel-line">
                {fun.origenes.map((o) => (
                  <tr key={o.origen}>
                    <td className="py-2.5 pr-2 font-medium capitalize">{o.origen}</td>
                    <td className="py-2.5 pr-2 text-right tabular-nums">{o.visitantes}</td>
                    <td className="py-2.5 pr-2 text-right tabular-nums">{o.registros}</td>
                    <td className="py-2.5 text-right tabular-nums text-panel-muted">{fmtPct(o.registros, o.visitantes)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Tarjeta>

        <Tarjeta className="p-5">
          <TituloBloque
            derecha={
              <span className="flex items-center gap-3 text-[11.5px] text-panel-faint">
                <span className="inline-flex items-center gap-1">
                  <span className="h-2 w-2 rounded-full bg-panel-line-strong" /> Visitas
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-2 w-2 rounded-full bg-panel-accent" /> Inscritos
                </span>
              </span>
            }
          >
            Últimos 14 días
          </TituloBloque>
          {dias14.length === 0 ? (
            <Vacio>Sin datos todavía.</Vacio>
          ) : (
            <ul className="space-y-2">
              {dias14.map(([dia, x]) => (
                <li key={dia} className="grid grid-cols-[3.25rem_1fr_4.5rem] items-center gap-3 text-[12.5px]">
                  <span className="text-panel-muted">{fmtFecha(dia).slice(0, 5)}</span>
                  <span className="space-y-1">
                    <span className="block h-1.5 rounded-full bg-panel-line-strong" style={{ width: `${(x.v / maxDia) * 100}%` }} />
                    <span className="block h-1.5 rounded-full bg-panel-accent" style={{ width: `${(x.i / maxDia) * 100}%` }} />
                  </span>
                  <span className="text-right tabular-nums text-panel-muted">
                    {x.v} · <strong className="font-semibold text-panel-ink">{x.i}</strong>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Tarjeta>
      </div>
    </>
  );
}

function Paso({ icono, etiqueta, valor, nota, tono = "neutro" }: { icono: "ojo" | "nuevoAlumno" | "mensaje"; etiqueta: string; valor: number; nota: string; tono?: "neutro" | "rojo" | "ok" }) {
  const color = { neutro: "text-panel-ink", rojo: "text-panel-accent", ok: "text-panel-ok" }[tono];
  const fondo = { neutro: "bg-panel-surface text-panel-muted", rojo: "bg-panel-accent-soft text-panel-accent", ok: "bg-panel-ok-soft text-panel-ok" }[tono];
  return (
    <div className="rounded-xl border border-panel-line bg-panel-surface/50 p-4">
      <div className="flex items-center gap-2.5">
        <span className={`flex h-8 w-8 items-center justify-center rounded-lg ${fondo}`}>
          <Icono n={icono} className="h-4 w-4" />
        </span>
        <span className="text-[13px] font-medium text-panel-muted">{etiqueta}</span>
      </div>
      <p className={`mt-3 text-[32px] font-semibold leading-none tracking-tight tabular-nums ${color}`}>{fmtNum(valor)}</p>
      <p className="mt-2 text-[12px] text-panel-faint">{nota}</p>
    </div>
  );
}

function Flecha({ pct }: { pct: string }) {
  return (
    <div className="flex items-center justify-center gap-1 text-panel-faint md:flex-col">
      <Icono n="derecha" className="h-4 w-4 rotate-90 md:rotate-0" />
      <span className="rounded-full bg-panel-surface px-2 py-0.5 text-[12px] font-semibold tabular-nums text-panel-muted ring-1 ring-panel-line">{pct}</span>
    </div>
  );
}
