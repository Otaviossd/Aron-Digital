import { Suspense } from "react";
import { redirect } from "next/navigation";
import { Encabezado, Estado, Kpi, LinkBoton, TablaPanel, Tarjeta, TituloBloque, Vacio, td } from "@/components/panel/ui";
import { fmtUsd, hace, nombrePlan, type FunilTrialAdmin, type ResumenAdmin } from "@/lib/admin";
import { cargarExcluidos, enLista } from "@/lib/excluidos";
import { cargarFinanzas } from "@/lib/finanzas-server";
import { fmtFecha, fmtNum, fmtPct, sesionPanel } from "@/lib/panel";

export const metadata = { title: "Curso online" };

type Embudo = { paginas: { path: string; visitantes: number; registros: number; checkout: number }[]; compras: number };
type Compra = { email: string; plan: string; status: string; purchased_at: string; refunded_at: string | null };

const PAGINAS: Record<string, string> = { "/captura": "Captura (lista de espera)", "/ventas": "Ventas US$1", "/ventas-completa": "Ventas precio completo" };

export default function CursoOnlinePage() {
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

  const L = enLista(await cargarExcluidos(supabase));
  const [{ data: r }, { data: ultimasD }, total, mes, { data: emb }, { data: ft }] = await Promise.all([
    supabase.rpc("admin_resumen"),
    supabase.from("subscriptions").select("email, plan, status, purchased_at, refunded_at").not("email", "in", L).order("purchased_at", { ascending: false }).limit(8),
    cargarFinanzas(supabase, null),
    cargarFinanzas(supabase, 30),
    supabase.rpc("admin_embudo", { p_days: 30 }),
    supabase.rpc("admin_funil_trial"),
  ]);
  const res = (r ?? null) as ResumenAdmin | null;
  if (!res) {
    return (
      <Tarjeta className="p-6">
        <Vacio>No pudimos leer los números del curso online. Confirmá que esta cuenta está en public.admins.</Vacio>
      </Tarjeta>
    );
  }
  const embudo = (emb ?? null) as Embudo | null;
  const trial = (ft ?? null) as FunilTrialAdmin | null;
  const ultimas = (ultimasD ?? []) as Compra[];
  const paginas = (embudo?.paginas ?? []).filter((p) => PAGINAS[p.path]).sort((a, b) => b.visitantes - a.visitantes);

  return (
    <>
      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi icono="alumnos" etiqueta="Alumnos con acceso" valor={res.activos} nota={`${res.activos_anual} de 1 año · ${res.activos_vitalicio} vitalicio${res.activos_trial ? ` · ${res.activos_trial} de US$1` : ""}`} />
        <Kpi icono="ojo" tono="info" etiqueta="Viendo esta semana" valor={res.viendo_7d} nota={`${res.viendo_24h} en 24 h · ${res.viendo_30d} en 30 días`} />
        <Kpi icono="tendencia" tono="rojo" etiqueta="Ventas en 7 días" valor={res.compras_7d} nota={`${res.compras} en total · ${res.reembolsos} reembolsos`} />
        <Kpi icono="financiero" tono="ok" etiqueta="Facturación real" valor={fmtUsd(total.f.neto)} nota={`Últimos 30 días: ${fmtUsd(mes.f.neto)} · neto de Hotmart`} />
      </div>

      <Tarjeta>
        <Encabezado
          icono="online"
          titulo="Curso online"
          sub="Ventas por Hotmart, alumnos y actividad de la plataforma"
          acciones={
            <>
              <LinkBoton href="/ventas" icono="pagina" externo>
                Ver página de ventas
              </LinkBoton>
              {s.rol === "admin" && (
                <LinkBoton href="/admin" icono="externo" tipo="primario">
                  Abrir admin del curso
                </LinkBoton>
              )}
            </>
          }
        />
        <TablaPanel
          titulo="Últimas compras"
          cuenta={ultimas.length}
          cabeceras={["Alumno", "Plan", "Fecha", "Estado"]}
          vacio={ultimas.length === 0 ? <Vacio>Todavía no hay compras.</Vacio> : undefined}
          pie="Sin contar compras de prueba del equipo. El detalle (reembolsos, tarifas, por oferta) está en el admin del curso."
        >
          {ultimas.map((c) => (
            <tr key={c.email + c.purchased_at}>
              <td className={`${td} font-medium`}>{c.email}</td>
              <td className={`${td} text-panel-muted`}>{nombrePlan(c.plan)}</td>
              <td className={`${td} whitespace-nowrap text-panel-muted`}>{fmtFecha(c.purchased_at)}</td>
              <td className={td}>{c.refunded_at ? <Estado tono="rojo">Reembolsada</Estado> : c.status === "active" ? <Estado tono="ok">Activa</Estado> : <Estado>{c.status}</Estado>}</td>
            </tr>
          ))}
        </TablaPanel>
      </Tarjeta>

      <div className="mt-6 grid gap-5 lg:grid-cols-2">
        <Tarjeta className="p-5">
          <TituloBloque derecha={<span className="text-[12px] text-panel-faint">Últimos 30 días</span>}>Embudo de las páginas</TituloBloque>
          {paginas.length === 0 ? (
            <Vacio>Sin visitas registradas en los últimos 30 días.</Vacio>
          ) : (
            <table className="w-full text-[13px]">
              <thead>
                <tr className="border-b border-panel-line text-left text-[11px] font-semibold uppercase tracking-wider text-panel-faint">
                  <th className="py-2 pr-2">Página</th>
                  <th className="py-2 pr-2 text-right">Visitas</th>
                  <th className="py-2 pr-2 text-right">Registros</th>
                  <th className="py-2 pr-2 text-right">Checkout</th>
                  <th className="py-2 text-right">Conv.</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-panel-line">
                {paginas.map((p) => (
                  <tr key={p.path}>
                    <td className="py-2.5 pr-2 font-medium">{PAGINAS[p.path]}</td>
                    <td className="py-2.5 pr-2 text-right tabular-nums">{fmtNum(p.visitantes)}</td>
                    <td className="py-2.5 pr-2 text-right tabular-nums">{fmtNum(p.registros)}</td>
                    <td className="py-2.5 pr-2 text-right tabular-nums">{fmtNum(p.checkout)}</td>
                    <td className="py-2.5 text-right tabular-nums text-panel-muted">{fmtPct(p.checkout || p.registros, p.visitantes)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {embudo && <p className="mt-3 text-[12px] text-panel-faint">{embudo.compras} compras en el período.</p>}
        </Tarjeta>

        <Tarjeta className="p-5">
          <TituloBloque>Entrada por US$1</TituloBloque>
          {!trial ? (
            <Vacio>Sin datos del funil de US$1.</Vacio>
          ) : (
            <ul className="divide-y divide-panel-line text-[13px]">
              {[
                ["Activos de US$1", trial.activos, "Entraron por el funil de entrada"],
                ["Vieron todo lo disponible", trial.completaron_contenido, "Terminaron lo que tienen abierto"],
                ["Dentro del plazo", trial.dentro_del_plazo, "Todavía pueden pasar a la promo"],
                ["Vencieron sin pasarse", trial.vencidos_sin_upgrade, "Candidatos a reenganche"],
                ["Compraron el curso", trial.convertidos, `${fmtPct(trial.convertidos, trial.activos + trial.convertidos)} de conversión`],
              ].map(([t, v, n]) => (
                <li key={t as string} className="flex items-center justify-between gap-3 py-2.5">
                  <div>
                    <p className="font-medium">{t}</p>
                    <p className="text-[12px] text-panel-faint">{n}</p>
                  </div>
                  <span className="text-lg font-semibold tabular-nums">{v}</span>
                </li>
              ))}
            </ul>
          )}
        </Tarjeta>

        <Tarjeta className="p-5">
          <TituloBloque>Clases más vistas</TituloBloque>
          {res.top_clases.length === 0 ? (
            <Vacio>Sin datos todavía.</Vacio>
          ) : (
            <ul className="divide-y divide-panel-line text-[13px]">
              {res.top_clases.map((c) => (
                <li key={c.title} className="flex items-center justify-between gap-3 py-2.5">
                  <span className="min-w-0 truncate font-medium">{c.title}</span>
                  <span className="whitespace-nowrap text-panel-muted">
                    {c.alumnos} alumnos · {c.vistas} aperturas
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Tarjeta>

        <Tarjeta className="p-5">
          <TituloBloque>Actividad reciente</TituloBloque>
          {res.actividad.length === 0 ? (
            <Vacio>Aparece apenas un alumno abra una clase.</Vacio>
          ) : (
            <ul className="divide-y divide-panel-line text-[13px]">
              {res.actividad.slice(0, 8).map((a, i) => (
                <li key={i} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    <p className="truncate font-medium">{a.clase}</p>
                    <p className="truncate text-[12px] text-panel-faint">{a.email}</p>
                  </div>
                  <span className="shrink-0 text-[12px] text-panel-faint">{hace(a.cuando)}</span>
                </li>
              ))}
            </ul>
          )}
        </Tarjeta>
      </div>
    </>
  );
}
