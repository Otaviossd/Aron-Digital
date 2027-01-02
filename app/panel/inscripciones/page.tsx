import { Suspense } from "react";
import { redirect } from "next/navigation";
import AccionesInscripcion from "@/components/panel/AccionesInscripcion";
import ActualizarSolo from "@/components/panel/ActualizarSolo";
import { BotonBorrarRechazada, BotonRevisar, EditarPagado } from "@/components/panel/AccionesAcademia";
import { IconoWhatsapp } from "@/components/panel/Icono";
import { FormFiltros } from "@/components/panel/Navegacion";
import { Chips, Estado, Tarjeta, TituloBloque, Vacio } from "@/components/panel/ui";
import { createAdminClient } from "@/lib/supabase/admin";
import { fmtFecha, fmtFechaHora, limpiarBusqueda, mensajeCobro, sesionPanel, waLink } from "@/lib/panel";
import { CUPOS_SALON, TURMAS, fmtGs, labelSalon, salonPorOrden, salonesDe } from "@/lib/turmas";

export const metadata = { title: "Inscripciones a la academia" };

type Ins = {
  id: string;
  created_at: string;
  nombre: string;
  email: string;
  phone: string | null;
  turma_key: string;
  turma_label: string;
  mensualidad_gs: number;
  matricula_gs: number;
  total_gs: number;
  comprobante_path: string;
  status: string;
  alumno_id: string | null;
  revisar?: boolean;
};

export default function InscripcionesPage(props: { searchParams: Promise<{ ver?: string; q?: string }> }) {
  return (
    <Suspense fallback={<div className="h-96" />}>
      <Contenido searchParams={props.searchParams} />
    </Suspense>
  );
}

async function Contenido({ searchParams }: { searchParams: Promise<{ ver?: string; q?: string }> }) {
  const { ver = "todas", q: qRaw = "" } = await searchParams;
  const q = limpiarBusqueda(qRaw);
  const s = await sesionPanel();
  if (!s) redirect("/equipo");
  const admin = createAdminClient();
  const { data, error } = await admin.from("inscripciones_academia").select("*").order("created_at", { ascending: false }).limit(300);
  if (error) {
    return (
      <Tarjeta className="p-6">
        <Vacio>
          Falta preparar la base de datos: corré <strong className="font-semibold text-panel-ink">supabase/inscripciones-academia.sql</strong> en el SQL Editor de Supabase y recargá.
        </Vacio>
      </Tarjeta>
    );
  }
  const filas = (data ?? []) as Ins[];
  // Links de los comprobantes: todos en un solo pedido (antes era uno por inscripción y la página tardaba).
  const urls = new Map<string, string>();
  const conPath = filas.filter((p) => p.comprobante_path);
  const alumnoIdsTodos = filas.filter((f) => f.alumno_id).map((f) => f.alumno_id as string);
  const [firmadas, cobrosR] = await Promise.all([
    conPath.length ? admin.storage.from("comprobantes").createSignedUrls(conPath.map((p) => p.comprobante_path), 3600) : Promise.resolve({ data: [] }),
    alumnoIdsTodos.length
      ? admin.from("academia_cobros").select("id, alumno_id, periodo, valor, pagado_gs, pagado_at, vence_at").in("alumno_id", alumnoIdsTodos).order("periodo")
      : Promise.resolve({ data: [] }),
  ]);
  (firmadas.data ?? []).forEach((r, i) => {
    if (r?.signedUrl) urls.set(conPath[i].id, r.signedUrl);
  });
  // Primer cobro de cada alumno aprobado (el de su primera clase): ahí se ve cuánto pagó y cuánto falta.
  type Cobro1 = { id: string; alumno_id: string; periodo: string; valor: number; pagado_gs: number; pagado_at: string | null; vence_at: string };
  const primerCobro = new Map<string, Cobro1>();
  for (const c of (cobrosR.data ?? []) as Cobro1[]) if (!primerCobro.has(c.alumno_id)) primerCobro.set(c.alumno_id, c);
  const pendientes = filas.filter((p) => p.status === "pending");
  const resto = filas.filter((p) => p.status !== "pending");
  // Búsqueda por nombre, email o teléfono (ignora tildes, mayúsculas y el formato del número).
  const norm = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const nq = norm(q);
  const dq = q.replace(/\D/g, "");
  const coincide = (p: Ins) => !nq || norm(`${p.nombre} ${p.email}`).includes(nq) || (dq.length >= 3 && (p.phone ?? "").replace(/\D/g, "").includes(dq));
  const pendientesV = pendientes.filter(coincide);
  const restoV = resto.filter(coincide);
  const qs = (v?: string) => {
    const u = new URLSearchParams();
    if (v) u.set("ver", v);
    if (q) u.set("q", q);
    const t = u.toString();
    return `/panel/inscripciones${t ? `?${t}` : ""}`;
  };

  // Salón de cada inscripción: por orden de llegada, 10 al Salón 1 y 10 al Salón 2 (turnos de 20).
  // Si ya está aprobada, se usa el salón real donde quedó el alumno.
  const salonDe = new Map<string, number>();
  const porTurma = new Map<string, Ins[]>();
  for (const f of filas) if (f.status !== "rejected") porTurma.set(f.turma_key, [...(porTurma.get(f.turma_key) ?? []), f]);
  for (const lista of porTurma.values()) {
    lista.sort((a, b) => a.created_at.localeCompare(b.created_at));
    lista.forEach((f, i) => salonDe.set(f.id, salonPorOrden(i)));
  }
  const alumnoIds = alumnoIdsTodos;
  if (alumnoIds.length) {
    const { data: als } = await admin.from("academia_alumnos").select("id, turma_id").in("id", alumnoIds);
    const turmaIds = [...new Set((als ?? []).map((a) => a.turma_id).filter(Boolean))] as string[];
    const { data: tts } = turmaIds.length ? await admin.from("academia_turmas").select("id, nome").in("id", turmaIds) : { data: [] as { id: string; nome: string }[] };
    const nombre = new Map((tts ?? []).map((t) => [t.id, t.nome]));
    for (const f of filas) {
      const a = (als ?? []).find((x) => x.id === f.alumno_id);
      const m = /Salón (\d)$/.exec(nombre.get(a?.turma_id ?? "") ?? "");
      if (m) salonDe.set(f.id, Number(m[1]));
    }
  }
  const etiqueta = (p: Ins) => {
    const t = TURMAS.find((x) => x.key === p.turma_key);
    return t && p.status !== "rejected" ? labelSalon(p.turma_label, salonDe.get(p.id) ?? 1, t.cupos) : p.turma_label;
  };
  const conLugares = TURMAS.filter((t) => (porTurma.get(t.key)?.length ?? 0) > 0);

  // Mensaje de WhatsApp con el link del recibo: WhatsApp muestra la imagen del recibo como vista previa.
  const reciboWa = (p: Ins) => {
    const c = p.alumno_id ? primerCobro.get(p.alumno_id) : undefined;
    const pagado = c && !c.pagado_at ? Number(c.pagado_gs) : p.total_gs;
    const falta = p.total_gs - pagado;
    const lineaPago = falta > 0 ? `Seña recibida: ${fmtGs(pagado)}\nTe queda: ${fmtGs(falta)} (para el ${fmtFecha(c?.vence_at)})` : `Total pagado: ${fmtGs(pagado)}`;
    return waLink(
      p.phone,
      `Hola ${p.nombre.trim().split(/\s+/)[0]}! Confirmamos tu pago y tu lugar en La Nueva Ola Academy ✅\n\nTurma: ${p.turma_label}\n${lineaPago}\n\nAcá está tu recibo:\nhttps://www.lanuevaolaacademy.com/recibo/${p.id}\n\n¡Te esperamos en la academia!`,
    );
  };

  // Completa / seña según el primer cobro del alumno.
  const estadoPago = (p: Ins): "completa" | "sena" | null => {
    if (p.status !== "approved") return null;
    const c = p.alumno_id ? primerCobro.get(p.alumno_id) : undefined;
    if (!c) return "completa";
    return c.pagado_at ? "completa" : "sena";
  };

  const fila = (p: Ins) => (
    <Tarjeta key={p.id} className="mb-3 p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="flex flex-wrap items-center gap-2 font-semibold">
            {p.nombre}
            {p.revisar && <span className="rounded-full bg-panel-accent-soft px-2 py-0.5 text-[11.5px] font-semibold text-panel-accent">A revisar</span>}
          </p>
          <p className="text-[13px] text-panel-muted">
            {p.email}
            {p.phone ? ` · ${p.phone}` : ""}
          </p>
          <p className="mt-1 text-[13px]">
            {etiqueta(p)} · {fmtGs(p.total_gs)}
            {p.matricula_gs === 0 ? " (sin matrícula)" : ` (incluye matrícula ${fmtGs(p.matricula_gs)})`} · <span className="text-panel-faint">{fmtFechaHora(p.created_at)}</span>
          </p>
          {p.status === "approved" && urls.get(p.id) && !/\.pdf$/i.test(p.comprobante_path) && (
            <a href={urls.get(p.id)} target="_blank" rel="noreferrer" className="mt-2 block w-fit" title="Ver comprobante">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={urls.get(p.id)} alt="Comprobante" loading="lazy" className="h-24 w-auto rounded-md border border-panel-line object-cover" />
            </a>
          )}
          {p.status === "pending" && urls.get(p.id) && !/\.pdf$/i.test(p.comprobante_path) && (
            <a href={urls.get(p.id)} target="_blank" rel="noreferrer" className="mt-3 block w-fit">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={urls.get(p.id)} alt="Comprobante" className="max-h-72 w-auto max-w-full rounded-lg border border-panel-line object-contain" />
              <span className="mt-1 block text-[12px] text-panel-muted">Revisá monto ({fmtGs(p.total_gs)}) y titular antes de aprobar. Tocá para ampliar.</span>
            </a>
          )}
          <div className="mt-2 flex gap-4 text-[13px] font-medium">
            {urls.get(p.id) && (
              <a href={urls.get(p.id)} target="_blank" rel="noreferrer" className="text-panel-accent underline">
                Ver comprobante
              </a>
            )}
            {waLink(p.phone) && (
              <a href={waLink(p.phone)!} target="_blank" rel="noreferrer" className="text-panel-accent underline">
                WhatsApp
              </a>
            )}
          </div>
        </div>
        {p.status === "rejected" ? (
          <div className="flex flex-col items-start gap-3 sm:items-end">
            <Estado tono="rojo">Rechazada</Estado>
            <BotonBorrarRechazada id={p.id} />
          </div>
        ) : (
          <div className="flex flex-col items-start gap-3 sm:items-end">
            {(() => {
              const c = p.alumno_id ? primerCobro.get(p.alumno_id) : undefined;
              if (!c) return null;
              const pagado = c.pagado_at ? Number(c.valor) : Number(c.pagado_gs);
              const falta = Number(c.valor) - pagado;
              const wa = falta > 0 ? waLink(p.phone, mensajeCobro({ nombre: p.nombre, periodo: c.periodo, valor: Number(c.valor), vence_at: c.vence_at, pagado })) : null;
              return (
                <>
                  <EditarPagado key={`${c.id}-${pagado}`} cobroId={c.id} valor={Number(c.valor)} pagado={pagado} />
                  {falta > 0 && (
                    <p className="text-[12px] text-panel-muted">
                      El resto vence el <strong className="font-semibold text-panel-ink">{fmtFecha(c.vence_at)}</strong> (su primera clase)
                    </p>
                  )}
                  {wa && (
                    <a href={wa} target="_blank" rel="noreferrer" className="inline-flex h-9 items-center gap-1.5 rounded-full border border-panel-line-strong px-3 text-[12.5px] font-medium text-panel-ink transition hover:border-panel-faint active:scale-95 sm:h-8">
                      <IconoWhatsapp className="h-3.5 w-3.5 text-[#1faa53]" /> Cobrar lo que falta
                    </a>
                  )}
                </>
              );
            })()}
            {p.status === "approved" && p.revisar && <BotonRevisar key={`${p.id}-${!!p.revisar}`} id={p.id} revisar={!!p.revisar} />}
            <AccionesInscripcion id={p.id} aprobada={p.status === "approved"} reciboWa={reciboWa(p)} reciboUrl={`/recibo/${p.id}`} total={p.total_gs} />
          </div>
        )}
      </div>
    </Tarjeta>
  );

  const capacidad = TURMAS.reduce((n, t) => n + t.cupos, 0);
  const aprobadas = filas.filter((f) => f.status === "approved");
  const vendidas = aprobadas.length;
  const libres = Math.max(0, capacidad - vendidas - pendientes.length);
  const primeros = aprobadas.map((f) => (f.alumno_id ? primerCobro.get(f.alumno_id) : undefined)).filter(Boolean) as Cobro1[];
  const cobrado = primeros.reduce((n, c) => n + (c.pagado_at ? Number(c.valor) : Number(c.pagado_gs)), 0);
  const faltaCobrar = primeros.reduce((n, c) => n + (c.pagado_at ? 0 : Number(c.valor) - Number(c.pagado_gs)), 0);
  const conSena = primeros.filter((c) => !c.pagado_at).length;
  const porNivel = (nivel: string) => {
    const t = TURMAS.filter((x) => x.nivel === nivel);
    const llaves = new Set(t.map((x) => x.key));
    return { vendidas: aprobadas.filter((f) => llaves.has(f.turma_key)).length, pend: pendientes.filter((f) => llaves.has(f.turma_key)).length, cap: t.reduce((n, x) => n + x.cupos, 0) };
  };
  const niveles = [
    { nombre: "Iniciante", ...porNivel("iniciante") },
    { nombre: "Avanzado", ...porNivel("avanzado") },
    { nombre: "The Barber Legacy", ...porNivel("educador") },
  ];

  return (
    <>
      <ActualizarSolo cadaSegundos={25} />
      <Tarjeta className="mb-8 p-5">
        <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
          <div>
            <p className="text-[13px] font-medium text-panel-muted">Vagas vendidas</p>
            <p className="text-[44px] font-bold leading-none tracking-tight">
              {vendidas}
              <span className="ml-2 text-[20px] font-medium text-panel-faint">de {capacidad}</span>
            </p>
          </div>
          <div className="text-right text-[13px] text-panel-muted">
            <p>
              <strong className="text-panel-ink">{pendientes.length}</strong> por aprobar · <strong className="text-panel-ink">{libres}</strong> libres
            </p>
            <p>
              Cobrado: <strong className="text-panel-ink">{fmtGs(cobrado)}</strong>
              {faltaCobrar > 0 && (
                <>
                  {" "}
                  · Falta cobrar: <strong className="text-panel-warn">{fmtGs(faltaCobrar)}</strong> ({conSena} con seña)
                </>
              )}
            </p>
          </div>
        </div>
        <div className="mt-4 flex h-2.5 overflow-hidden rounded-full bg-panel-line">
          <div className="bg-panel-ok" style={{ width: `${(vendidas / capacidad) * 100}%` }} />
          <div className="bg-panel-accent/40" style={{ width: `${(pendientes.length / capacidad) * 100}%` }} />
        </div>
        <div className="mt-4 grid gap-2 text-[13px] sm:grid-cols-3">
          {niveles.map((n) => (
            <p key={n.nombre} className="flex justify-between gap-3 rounded-xl bg-panel-surface px-3 py-2">
              <span className="text-panel-muted">{n.nombre}</span>
              <span className="font-semibold">
                {n.vendidas}
                {n.pend > 0 && <span className="font-normal text-panel-faint"> +{n.pend}</span>} / {n.cap}
              </span>
            </p>
          ))}
        </div>
      </Tarjeta>

      <TituloBloque>Por aprobar ({pendientesV.length})</TituloBloque>
      {pendientesV.length ? pendientesV.map(fila) : <Vacio icono="alerta">{q ? "Ningún pendiente coincide con la búsqueda." : "No hay inscripciones pendientes."}</Vacio>}

      <div className="mt-8">
        <TituloBloque>Lugares ocupados por turma</TituloBloque>
        {conLugares.length ? (
          <Tarjeta className="grid gap-x-6 gap-y-1 p-4 text-[13px] sm:grid-cols-2">
            {conLugares.map((t) => {
              const lista = porTurma.get(t.key) ?? [];
              const n = salonesDe(t.cupos);
              return (
                <div key={t.key} className="flex flex-col gap-0.5">
                  <p className="flex justify-between gap-3">
                    <span className="font-medium">{t.label}</span>
                    <span className="font-semibold">
                      {lista.length} / {t.cupos}
                    </span>
                  </p>
                  {n > 1 &&
                    Array.from({ length: n }, (_, i) => i + 1).map((sa) => (
                      <p key={sa} className="flex justify-between gap-3 pl-3 text-panel-muted">
                        <span>Salón {sa}</span>
                        <span>
                          {lista.filter((f) => salonDe.get(f.id) === sa).length} / {CUPOS_SALON}
                        </span>
                      </p>
                    ))}
                </div>
              );
            })}
          </Tarjeta>
        ) : (
          <Vacio icono="alerta">Todavía no hay inscripciones.</Vacio>
        )}
      </div>

      {resto.length > 0 && (
        <div className="mt-8">
          <TituloBloque>Ya revisadas</TituloBloque>
      <FormFiltros className="mb-3 flex gap-2">
        {ver !== "todas" && <input type="hidden" name="ver" value={ver} />}
        <input
          type="search"
          name="q"
          defaultValue={q}
          placeholder="Buscar alumno por nombre, email o teléfono"
          autoComplete="off"
          className="h-11 w-full rounded-xl border border-panel-line-strong bg-panel-card px-4 text-[14px] text-panel-ink outline-none placeholder:text-panel-faint focus:border-panel-accent"
        />
      </FormFiltros>
          <div className="mb-4">
            <Chips
              items={[
                { label: "Todas", href: qs(), activo: ver === "todas", cuenta: restoV.length },
                { label: "Pagaron todo", href: qs("completas"), activo: ver === "completas", cuenta: restoV.filter((p) => estadoPago(p) === "completa").length },
                { label: "Pagaron seña", href: qs("sena"), activo: ver === "sena", cuenta: restoV.filter((p) => estadoPago(p) === "sena").length },
                ...(resto.some((p) => p.revisar) || ver === "revisar"
                  ? [{ label: "A revisar", href: qs("revisar"), activo: ver === "revisar", cuenta: restoV.filter((p) => p.revisar).length }]
                  : []),
                { label: "Rechazadas", href: qs("rechazadas"), activo: ver === "rechazadas", cuenta: restoV.filter((p) => p.status === "rejected").length },
              ]}
            />
          </div>
          {(() => {
            const lista = restoV.filter((p) =>
              ver === "completas" ? estadoPago(p) === "completa" : ver === "sena" ? estadoPago(p) === "sena" : ver === "revisar" ? p.revisar : ver === "rechazadas" ? p.status === "rejected" : true,
            );
            return lista.length ? lista.map(fila) : <Vacio>No hay inscripciones en este filtro.</Vacio>;
          })()}
        </div>
      )}
    </>
  );
}
