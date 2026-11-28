import { Suspense } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { cargarExcluidos, enLista } from "@/lib/excluidos";
import { cargarFinanzas } from "@/lib/finanzas-server";
import { estadoConfig, fmtFecha, fmtUsd, hace, nombrePlan, type FunilTrialAdmin, type ResumenAdmin } from "@/lib/admin";
import { Dato, Seccion, Tabla, Titulo, Vacio } from "@/components/admin/ui";
import ContactosTrial, { type ContactoTrial } from "@/components/admin/ContactosTrial";

type FunilPagina = { visitantes: number; checkout: number; contactos: number; compraron: number };

const RANGOS = [7, 30, 90, 365];
const pct = (a: number, b: number) => (b > 0 ? `${Math.round((a / b) * 1000) / 10}%` : "—");

export default function AdminResumenPage(props: PageProps<"/admin">) {
  return (
    <Suspense fallback={<div className="h-96" />}>
      <Resumen searchParams={props.searchParams} />
    </Suspense>
  );
}

const FECHA_RE = /^\d{4}-\d{2}-\d{2}$/;
const unoSp = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

async function Resumen({ searchParams }: { searchParams: Promise<{ d?: string | string[]; desde?: string | string[]; hasta?: string | string[] }> }) {
  const sp = await searchParams;
  const crudo = Number(unoSp(sp.d));
  const dias = RANGOS.includes(crudo) ? crudo : 30;
  const desde = unoSp(sp.desde);
  const hasta = unoSp(sp.hasta);
  // Rango propio: solo si las dos fechas son válidas y "desde" no es posterior a "hasta".
  const rangoPropio = FECHA_RE.test(desde) && FECHA_RE.test(hasta) && desde <= hasta;
  const supabase = await createClient();
  const L = enLista(await cargarExcluidos(supabase));
  const [{ data: r }, { data: ultimas }, fin, { data: ft }, { data: fp }, { data: contactosD }, { data: enviosUrgente }] = await Promise.all([
    supabase.rpc("admin_resumen"),
    supabase.from("subscriptions").select("email, plan, status, purchased_at, refunded_at").not("email", "in", L).order("purchased_at", { ascending: false }).limit(6),
    cargarFinanzas(supabase, null),
    // Funil de entrada por US$1 (requiere haber corrido supabase/funil-us1-metricas.sql; si no, queda null y no se muestra la sección).
    supabase.rpc("admin_funil_trial"),
    // Funil de la página de ventas (requiere supabase/funil-us1-pagina.sql; si no, queda null y no se muestra).
    rangoPropio ? supabase.rpc("admin_funil_trial_pagina", { p_desde: desde, p_hasta: hasta }) : supabase.rpc("admin_funil_trial_pagina", { p_days: dias }),
    supabase
      .from("leads")
      .select("id, email, name, phone, created_at, checkout_at, converted_at, unsubscribed_at")
      .not("checkout_at", "is", null)
      .not("email", "in", L)
      .order("checkout_at", { ascending: false })
      .limit(300),
    supabase.from("email_sends").select("lead_id, step").eq("sequence", "urgente"),
  ]);
  const funilPagina = (fp ?? null) as FunilPagina | null;
  const contactos = (contactosD ?? []) as ContactoTrial[];
  const urgentePorLead = new Map<string, number[]>();
  for (const e of enviosUrgente ?? []) urgentePorLead.set(e.lead_id, [...(urgentePorLead.get(e.lead_id) ?? []), e.step]);
  const res = (r ?? null) as ResumenAdmin | null;
  const funilTrial = (ft ?? null) as FunilTrialAdmin | null;
  if (!res) return <Vacio>No pudimos leer los números. Ejecutá de nuevo supabase/schema.sql en el SQL Editor y recargá.</Vacio>;

  const config = estadoConfig();
  const pendientes = [...config.pagos, ...config.email, ...config.sitio].filter((c) => !c.ok && !("opcional" in c && c.opcional));

  return (
    <>
      <Titulo titulo="Resumen" sub="Cómo va el curso hoy: alumnos, actividad y ventas." />


      {pendientes.length > 0 && (
        <div className="mb-10 rounded-2xl border border-amber-400/20 bg-amber-400/[0.04] p-5">
          <p className="text-sm font-medium text-amber-200">Falta terminar la configuración</p>
          <p className="mt-1 text-sm text-muted">
            {pendientes.map((p) => p.etiqueta).join(" · ")}.{" "}
            <Link href="/admin/email" className="text-ink underline underline-offset-4">
              Ver detalle
            </Link>
          </p>
        </div>
      )}

      <div className="mb-12 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Dato valor={res.activos} etiqueta="Alumnos con acceso" nota={`${res.activos_anual} de 1 año · ${res.activos_vitalicio} vitalicio · sin contar los de US$1`} />
        <Dato valor={res.viendo_7d} etiqueta="Viendo esta semana" nota={`${res.viendo_24h} en las últimas 24 h · ${res.viendo_30d} en 30 días`} />
        <Dato valor={res.compras_7d} etiqueta="Compras en 7 días" nota={`${res.compras} en total`} />
        <Dato
          valor={fmtUsd(fin.f.neto)}
          etiqueta="Facturación real"
          nota={`Bruto ${fmtUsd(fin.f.bruto)} menos reembolsos y tarifas de la Hotmart${fin.f.estimadas ? " · con datos estimados" : ""}`}
        />
      </div>

      <div className="mb-12 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Dato valor={res.vistas} etiqueta="Clases abiertas" />
        <Dato valor={res.completadas} etiqueta="Clases completadas" />
        <Dato valor={`${res.modulos} / ${res.aulas}`} etiqueta="Módulos / clases publicadas" />
        <Dato valor={res.reembolsos} etiqueta="Reembolsos" />
      </div>

      {funilPagina ? (
        <Seccion
          titulo="Página de ventas (US$1)"
          sub="De cuánta gente entra a la página a cuánta compra. El checkout cuenta a quien dejó sus datos y pasó al pago."
        >
          <div className="mb-4 flex flex-wrap items-center gap-3">
            <div className="flex w-fit gap-1 rounded-full border border-line p-1 text-sm">
              {RANGOS.map((r) => (
                <Link key={r} href={`/admin?d=${r}`} className={`rounded-full px-3.5 py-1.5 transition ${!rangoPropio && r === dias ? "bg-white/10 font-medium text-ink" : "text-muted hover:text-ink"}`}>
                  {r === 365 ? "1 año" : `${r} días`}
                </Link>
              ))}
            </div>
            <form action="/admin" className={`flex flex-wrap items-center gap-2 rounded-full border p-1 pl-4 text-sm ${rangoPropio ? "border-white/30 bg-white/[0.06]" : "border-line"}`}>
              <label className="text-muted" htmlFor="f-desde">Desde</label>
              <input id="f-desde" type="date" name="desde" required defaultValue={rangoPropio ? desde : ""} className="rounded-lg border border-line bg-transparent px-2 py-1 text-ink [color-scheme:dark]" />
              <label className="text-muted" htmlFor="f-hasta">hasta</label>
              <input id="f-hasta" type="date" name="hasta" required defaultValue={rangoPropio ? hasta : ""} className="rounded-lg border border-line bg-transparent px-2 py-1 text-ink [color-scheme:dark]" />
              <button className="rounded-full bg-white/10 px-3.5 py-1.5 font-medium text-ink transition hover:bg-white/15">Filtrar</button>
            </form>
          </div>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Dato valor={funilPagina.visitantes} etiqueta="Llegaron a la página" nota="Visitantes únicos de /ventas" />
            <Dato valor={funilPagina.checkout} etiqueta="Llegaron al checkout" nota={`${pct(funilPagina.checkout, funilPagina.visitantes)} de los que entraron`} />
            <Dato valor={funilPagina.compraron} etiqueta="Compraron" nota={`${pct(funilPagina.compraron, funilPagina.checkout)} de los que llegaron al checkout`} />
            <Dato valor={Math.max(0, funilPagina.contactos - funilPagina.compraron)} etiqueta="Dejaron datos y no compraron" nota="Para escribirles abajo" />
          </div>
        </Seccion>
      ) : (
        <Vacio>Para ver el funil de la página, corré supabase/funil-us1-pagina.sql en el SQL Editor de Supabase.</Vacio>
      )}

      {funilTrial && (
        <Seccion
          titulo="Funil de entrada (US$1)"
          sub="Separado de los alumnos que ya compraron: quién entró por US$1, quién vio todo lo disponible y quién dejó vencer el plazo sin pasar a la promo."
        >
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
            <Dato valor={funilTrial.activos} etiqueta="Activos de US$1" nota="Entraron por el funil de entrada" />
            <Dato valor={funilTrial.completaron_contenido} etiqueta="Vieron todo lo disponible" nota="Ya terminaron el Módulo 1 y las clases abiertas del 2" />
            <Dato valor={funilTrial.dentro_del_plazo} etiqueta="Dentro del plazo" nota="Todavía pueden pasar a la promo de US$25" />
            <Dato valor={funilTrial.vencidos_sin_upgrade} etiqueta="Vencieron sin pasarse" nota="Candidatos a una promo de reenganche (20%, 10%...)" />
            <Dato valor={funilTrial.convertidos} etiqueta="Compraron el curso" nota="Pasaron de US$1 al acceso completo" />
          </div>
        </Seccion>
      )}

      <ContactosTrial contactos={contactos} urgentePorLead={urgentePorLead} />

      <div className="grid gap-12 lg:grid-cols-2">
        <Seccion titulo="Actividad reciente" sub="Últimas clases abiertas por los alumnos">
          {res.actividad.length === 0 ? (
            <Vacio>Todavía no hay actividad. Aparece acá apenas un alumno abra una clase.</Vacio>
          ) : (
            <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface text-sm">
              {res.actividad.map((a, i) => (
                <li key={i} className="flex items-center justify-between gap-4 px-4 py-3">
                  <div className="min-w-0">
                    <p className="truncate font-medium">{a.clase}</p>
                    <p className="truncate text-xs text-faint">{a.email}</p>
                  </div>
                  <span className="shrink-0 text-xs text-faint">{hace(a.cuando)}</span>
                </li>
              ))}
            </ul>
          )}
        </Seccion>

        <Seccion titulo="Clases más vistas">
          {res.top_clases.length === 0 ? (
            <Vacio>Sin datos todavía.</Vacio>
          ) : (
            <Tabla cabeceras={["Clase", "Alumnos", "Aperturas"]}>
              {res.top_clases.map((c) => (
                <tr key={c.title}>
                  <td className="px-4 py-3 font-medium">{c.title}</td>
                  <td className="px-4 py-3 tabular-nums text-muted">{c.alumnos}</td>
                  <td className="px-4 py-3 tabular-nums text-muted">{c.vistas}</td>
                </tr>
              ))}
            </Tabla>
          )}
        </Seccion>
      </div>

      <Seccion titulo="Últimas compras">
        {!ultimas || ultimas.length === 0 ? (
          <Vacio>Todavía no hay compras.</Vacio>
        ) : (
          <Tabla cabeceras={["Email", "Plan", "Fecha"]}>
            {ultimas.map((x) => (
              <tr key={x.email + x.purchased_at}>
                <td className="px-4 py-3">{x.email}</td>
                <td className="px-4 py-3 text-muted">{nombrePlan(x.plan)}</td>
                <td className="px-4 py-3 text-muted">{x.refunded_at ? "Reembolsada" : fmtFecha(x.purchased_at)}</td>
              </tr>
            ))}
          </Tabla>
        )}
        <p className="mt-3 text-xs text-faint">
          “Viendo” cuenta alumnos que abrieron al menos una clase en el período. Aparecen en cuanto entran a una clase.
        </p>
      </Seccion>
    </>
  );
}
