import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import BotonEnviar from "@/components/panel/BotonEnviar";
import { cambiarActivoGrupo, crearGruposAcademia } from "@/app/panel/acciones";
import { BotonImprimir } from "@/components/panel/Cliente";
import { FormGrupo } from "@/components/panel/Formularios";
import Icono from "@/components/panel/Icono";
import { AvisoOk, AvisoSql, Cajon, Chips, Encabezado, Estado, Kpi, TablaPanel, Tarjeta, Vacio, claseAccion, claseAccionGris, td } from "@/components/panel/ui";
import { ETIQUETA_ROL, conParams, diasHasta, fmtFecha, fmtGs, fmtPeriodo, leerParams, periodoActual, sesionPanel, type Grupo, type ResumenAcademia } from "@/lib/panel";

export const metadata = { title: "Grupos" };

const BASE = "/panel/academia/grupos";

export default function GruposPage(props: PageProps<"/panel/academia/grupos">) {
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

  const [{ data: gruposD, error }, { data: resD }] = await Promise.all([s.supabase.rpc("admin_academia_turmas"), s.supabase.rpc("admin_academia_resumen")]);
  if (error) {
    return (
      <Tarjeta className="p-6">
        <AvisoSql />
      </Tarjeta>
    );
  }

  const ver = sp.ver ?? "activos";
  const todos = (gruposD ?? []) as Grupo[];
  const grupos = ver === "todos" ? todos : todos.filter((g) => (ver === "inactivos" ? !g.activo : g.activo));
  const res = (resD ?? null) as ResumenAcademia | null;
  const activos = todos.filter((g) => g.activo);
  const enGrupos = activos.reduce((t, g) => t + g.alumnos_activos, 0);
  const sinGrupo = Math.max(0, (res?.activos ?? 0) - enGrupos);
  const proximo = activos
    .filter((g) => g.data_inicio && diasHasta(g.data_inicio) >= 0)
    .sort((a, b) => (a.data_inicio! < b.data_inicio! ? -1 : 1))[0];

  const aqui = conParams(BASE, { ver: sp.ver }, {});
  const editando = sp.editar ? todos.find((g) => g.id === sp.editar) : null;
  const mes = fmtPeriodo(periodoActual(), true);

  return (
    <>
      <AvisoOk texto={sp.ok} />

      <Chips
        className="mb-5"
        items={[
          { href: BASE, label: "Activos", icono: "grupos", activo: ver === "activos", cuenta: activos.length },
          { href: `${BASE}?ver=inactivos`, label: "Inactivos", activo: ver === "inactivos", cuenta: todos.length - activos.length },
          { href: `${BASE}?ver=todos`, label: "Todos", activo: ver === "todos", cuenta: todos.length },
        ]}
      />

      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi icono="grupos" etiqueta="Grupos activos" valor={activos.length} nota={`${todos.length} creados en total`} />
        <Kpi icono="alumnos" etiqueta="Alumnos en grupos" valor={enGrupos} nota={sinGrupo ? `${sinGrupo} activos todavía sin grupo` : "Todos los activos tienen grupo"} tono={sinGrupo ? "aviso" : "neutro"} href={sinGrupo ? "/panel/academia?grupo=sin" : undefined} />
        <Kpi icono="financiero" etiqueta="Facturación esperada" valor={fmtGs(activos.reduce((t, g) => t + Number(g.facturacion_esperada), 0))} nota="Por mes, sumando los grupos activos" />
        <Kpi
          icono="calendario"
          tono="info"
          etiqueta="Próximo inicio"
          valor={proximo ? fmtFecha(proximo.data_inicio) : "—"}
          nota={proximo ? `${proximo.nome} · ${diasHasta(proximo.data_inicio!) === 0 ? "empieza hoy" : `en ${diasHasta(proximo.data_inicio!)} días`}` : "Ningún grupo con fecha futura"}
        />
      </div>

      <Tarjeta>
        <Encabezado
          icono="grupos"
          titulo="Grupos"
          sub="Cada grupo empieza en una fecha distinta y tiene sus propios alumnos"
          rol={`${ETIQUETA_ROL[s.rol]} (podés editar)`}
          acciones={
            <>
              <BotonImprimir />
              <form action={crearGruposAcademia.bind(null, aqui)}>
                <BotonEnviar className="inline-flex h-9 touch-manipulation items-center gap-1.5 rounded-full border border-panel-line px-4 text-[13px] font-medium transition hover:bg-panel-line/40" pendiente="Creando…">
                  Crear todos los grupos
                </BotonEnviar>
              </form>
              <Link href={conParams(BASE, { ver: sp.ver }, { nuevo: "1" })} scroll={false} className="inline-flex h-9 items-center gap-1.5 rounded-full bg-panel-accent px-4 text-[13px] font-medium text-white shadow-[0_2px_8px_rgba(229,56,59,0.3)] transition hover:bg-panel-accent-hover">
                <Icono n="mas" className="h-4 w-4" /> Nuevo grupo
              </Link>
            </>
          }
        />

        <TablaPanel
          titulo={ver === "inactivos" ? "Grupos inactivos" : ver === "todos" ? "Todos los grupos" : "Grupos activos"}
          cuenta={grupos.length}
          cabeceras={["Grupo", "Inicio", "Alumnos", { t: "Facturación / mes", derecha: true }, { t: `Cobrado ${mes}`, derecha: true }, "Atrasados", "Estado", { t: "Acciones", derecha: true }]}
          vacio={grupos.length === 0 ? <Vacio icono="grupos">{ver === "activos" ? "No hay grupos activos. Creá el primero con “Nuevo grupo”." : "No hay grupos acá."}</Vacio> : undefined}
        >
          {grupos.map((g) => {
            const dias = g.data_inicio ? diasHasta(g.data_inicio) : null;
            const avance = Number(g.facturacion_esperada) > 0 ? Number(g.cobrado_periodo) / Number(g.facturacion_esperada) : 0;
            return (
              <tr key={g.id} className={g.activo ? "" : "opacity-55"}>
                <td className={`${td} min-w-[200px]`}>
                  <p className="font-semibold">{g.nome}</p>
                  <p className="text-[12px] text-panel-faint">{[g.horario, g.notes].filter(Boolean).join(" · ") || "—"}</p>
                </td>
                <td className={`${td} whitespace-nowrap`}>
                  <p>{fmtFecha(g.data_inicio)}</p>
                  {dias !== null && dias > 0 && <p className="text-[12px] text-panel-info">Empieza en {dias} días</p>}
                  {dias !== null && dias === 0 && <p className="text-[12px] text-panel-info">Empieza hoy</p>}
                </td>
                <td className={`${td} whitespace-nowrap`}>
                  <span className="font-semibold tabular-nums">{g.alumnos_activos}</span>
                  <span className="text-panel-faint"> activos</span>
                  {g.alumnos_total !== g.alumnos_activos && <p className="text-[12px] text-panel-faint">{g.alumnos_total} en total</p>}
                </td>
                <td className={`${td} whitespace-nowrap text-right tabular-nums`}>{fmtGs(g.facturacion_esperada)}</td>
                <td className={`${td} whitespace-nowrap text-right`}>
                  <p className="font-semibold tabular-nums text-panel-ok">{fmtGs(g.cobrado_periodo)}</p>
                  <div className="ml-auto mt-1 h-1 w-20 overflow-hidden rounded-full bg-panel-line">
                    <div className="h-full rounded-full bg-panel-ok" style={{ width: `${Math.min(100, avance * 100)}%` }} />
                  </div>
                </td>
                <td className={td}>{g.atrasados > 0 ? <Estado tono="rojo">{g.atrasados} atrasados</Estado> : <span className="text-panel-faint">0</span>}</td>
                <td className={td}>{g.activo ? <Estado tono="ok">Activo</Estado> : <Estado>Inactivo</Estado>}</td>
                <td className={td}>
                  <div className="flex items-center justify-end gap-1.5">
                    <Link href={`/panel/academia?grupo=${g.id}`} className={claseAccionGris}>
                      <Icono n="alumnos" className="h-3.5 w-3.5" /> Alumnos
                    </Link>
                    <Link href={`/panel/academia/financiero?grupo=${g.id}`} className={claseAccionGris}>
                      <Icono n="financiero" className="h-3.5 w-3.5" /> Cobros
                    </Link>
                    <Link href={conParams(BASE, { ver: sp.ver }, { editar: g.id })} scroll={false} className={claseAccion}>
                      <Icono n="editar" className="h-3.5 w-3.5" /> Editar
                    </Link>
                    <form action={cambiarActivoGrupo.bind(null, g.id, !g.activo, aqui)}>
                      <button className={claseAccionGris} title={g.activo ? "Desactivar grupo" : "Activar grupo"} aria-label={g.activo ? "Desactivar grupo" : "Activar grupo"}>
                        <Icono n="apagar" className="h-3.5 w-3.5" />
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
        <Cajon titulo="Nuevo grupo" sub="Academia presencial" cerrarHref={aqui} error={sp.error}>
          <FormGrupo volver={conParams(BASE, { ver: sp.ver, nuevo: "1" }, {})} />
        </Cajon>
      )}
      {editando && (
        <Cajon titulo={`Editar · ${editando.nome}`} sub="Academia presencial" cerrarHref={aqui} error={sp.error}>
          <FormGrupo grupo={editando} volver={conParams(BASE, { ver: sp.ver, editar: editando.id }, {})} />
        </Cajon>
      )}
    </>
  );
}
