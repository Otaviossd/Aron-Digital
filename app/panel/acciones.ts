"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { normalizarTelefono } from "@/lib/telefono";
import { createAdminClient } from "@/lib/supabase/admin";
import { liberarPago } from "@/lib/pagoManual";
import { CUPOS_SALON, TURMAS, fechaPrimeraClase, fmtGs, labelSalon, salonesDe, salonPorOrden, turmaPorKey } from "@/lib/turmas";

// Acciones del panel (/panel). Todas vuelven a la página desde donde se llamaron ("volver"),
// cierran el panel lateral y muestran un aviso (?ok=...) o, si algo falló, lo dejan abierto con
// el error (?error=...).

async function exigirEquipo() {
  const supabase = await createClient();
  const { data: ok } = await supabase.rpc("is_admin");
  if (ok !== true) redirect("/equipo");
  return supabase;
}

const texto = (f: FormData, k: string) => {
  const v = f.get(k);
  return typeof v === "string" ? v.trim() : "";
};

const CAJON = ["nuevo", "editar", "error", "ok", "nombre", "tel", "email", "de"];

function destino(volver: string, cambios: Record<string, string | null>, cerrarCajon: boolean) {
  const seguro = volver.startsWith("/panel") && !volver.startsWith("//") ? volver : "/panel";
  const u = new URL(seguro, "http://panel.local");
  u.searchParams.delete("ok");
  u.searchParams.delete("error");
  if (cerrarCajon) for (const k of CAJON) u.searchParams.delete(k);
  for (const [k, v] of Object.entries(cambios)) {
    if (v === null) u.searchParams.delete(k);
    else u.searchParams.set(k, v);
  }
  return `${u.pathname}${u.search}`;
}

function listo(volver: string, mensaje: string): never {
  revalidatePath("/panel", "layout");
  redirect(destino(volver, { ok: mensaje }, true));
}

function fallo(volver: string, mensaje: string, extra: Record<string, string | null> = {}): never {
  redirect(destino(volver, { error: mensaje, ...extra }, false));
}

// ---------------------------------------------------------------- clase gratis

// Marca a mano que un inscrito ya entró al grupo de WhatsApp (sale de "Faltan entrar").
export async function marcarEntroGrupo(formData: FormData) {
  const volver = texto(formData, "volver") || "/panel/captacion";
  const supabase = await exigirEquipo();
  const id = texto(formData, "id");
  if (!id) fallo(volver, "Falta el inscrito.");
  const { error } = await supabase.rpc("marcar_entro_grupo", { p_id: id });
  if (error) fallo(volver, "No se pudo marcar. Corré supabase/marcar-entro-grupo.sql en el SQL Editor.");
  listo(volver, "Marcado como entró al grupo.");
}

// ---------------------------------------------------------------- alumnos

export async function guardarAlumno(formData: FormData) {
  const volver = texto(formData, "volver") || "/panel/academia";
  const supabase = await exigirEquipo();
  const id = texto(formData, "id") || null;

  const name = texto(formData, "name");
  const telCrudo = texto(formData, "phone");
  const email = texto(formData, "email").toLowerCase() || null;
  // Si falla, lo escrito vuelve al formulario (solo al crear; al editar se relee de la base).
  const devolver: Record<string, string | null> = id ? {} : { nombre: name || null, tel: telCrudo || null, email };

  if (!name) fallo(volver, "Falta el nombre del alumno.", devolver);

  const valorTexto = texto(formData, "plan_valor").replace(/[^\d]/g, "");
  const plan_valor = valorTexto ? parseInt(valorTexto, 10) : NaN;
  if (!Number.isFinite(plan_valor) || plan_valor < 0) fallo(volver, "La cuota mensual no es válida (solo números, en guaraníes).", devolver);

  const inicio = /^\d{4}-\d{2}-\d{2}$/.test(texto(formData, "inicio")) ? texto(formData, "inicio") : null;
  const diaEscrito = parseInt(texto(formData, "dia_vencimento") || "", 10);
  const diaInicio = inicio ? Math.min(28, Number(inicio.slice(8, 10))) : null;
  const dia = Number.isFinite(diaEscrito) ? diaEscrito : (diaInicio ?? 10);
  const dia_vencimento = dia >= 1 && dia <= 28 ? dia : 10;

  const telNormal = telCrudo ? normalizarTelefono(telCrudo) : null;
  if (telCrudo && !telNormal) fallo(volver, "Ese WhatsApp no parece válido: tiene que tener el código de país (ej. +595 981 234 567).", devolver);
  const phone = telNormal ? `+${telNormal}` : null;

  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fallo(volver, "Ese email no parece válido.", devolver);

  const fila = {
    name,
    phone,
    email,
    plan_valor,
    dia_vencimento,
    inicio,
    turma_id: texto(formData, "turma_id") || null,
    origen: texto(formData, "origen") || null,
    notes: texto(formData, "notes") || null,
    activo: formData.get("activo") === "on",
    updated_at: new Date().toISOString(),
  };

  if (!id) {
    // Anti-duplicado: si se tocó el botón varias veces, no se crea el mismo alumno de nuevo.
    const hace = new Date(Date.now() - 2 * 60 * 1000).toISOString();
    let q = supabase.from("academia_alumnos").select("id", { count: "exact", head: true }).eq("name", name).gte("created_at", hace);
    q = phone ? q.eq("phone", phone) : q.is("phone", null);
    q = fila.turma_id ? q.eq("turma_id", fila.turma_id) : q.is("turma_id", null);
    const { count } = await q;
    if ((count ?? 0) > 0) listo(volver, `${name} ya estaba agregado.`);
  }
  const { error } = id ? await supabase.from("academia_alumnos").update(fila).eq("id", id) : await supabase.from("academia_alumnos").insert(fila);
  if (error) fallo(volver, `No se pudo guardar: ${error.message}`, devolver);

  listo(volver, id ? `Cambios de ${name} guardados.` : `${name} agregado como alumno.`);
}

export async function cambiarActivo(id: string, activo: boolean, volver: string, _formData: FormData) {
  const supabase = await exigirEquipo();
  const { error } = await supabase.from("academia_alumnos").update({ activo, updated_at: new Date().toISOString() }).eq("id", id);
  if (error) fallo(volver, error.message);
  listo(volver, activo ? "Alumno activado." : "Alumno desactivado: ya no se le generan cobros.");
}

// ---------------------------------------------------------------- grupos

export async function guardarGrupo(formData: FormData) {
  const volver = texto(formData, "volver") || "/panel/academia/grupos";
  const supabase = await exigirEquipo();
  const id = texto(formData, "id") || null;

  const nome = texto(formData, "nome");
  if (!nome) fallo(volver, "Falta el nombre del grupo.");

  const fila = {
    nome,
    data_inicio: texto(formData, "data_inicio") || null,
    horario: texto(formData, "horario") || null,
    notes: texto(formData, "notes") || null,
    activo: formData.get("activo") === "on",
  };

  const { error } = id ? await supabase.from("academia_turmas").update(fila).eq("id", id) : await supabase.from("academia_turmas").insert(fila);
  if (error) fallo(volver, `No se pudo guardar: ${error.message}`);
  listo(volver, id ? `Grupo "${nome}" actualizado.` : `Grupo "${nome}" creado.`);
}

// Crea de una vez todos los grupos de la academia presencial (cada turma y, en los turnos de 20, sus dos salones).
// Solo agrega los que faltan: se puede apretar varias veces sin duplicar nada.
export async function crearGruposAcademia(volver: string, _formData: FormData) {
  const supabase = await exigirEquipo();
  const { data: existentes, error: e0 } = await supabase.from("academia_turmas").select("nome");
  if (e0) fallo(volver, `No se pudo leer los grupos: ${e0.message}`);
  const ya = new Set((existentes ?? []).map((g) => g.nome));
  const nuevos: { nome: string; horario: string; notes: string; activo: boolean }[] = [];
  for (const t of TURMAS) {
    for (let sa = 1; sa <= salonesDe(t.cupos); sa++) {
      const nome = labelSalon(t.label, sa, t.cupos);
      if (!ya.has(nome)) nuevos.push({ nome, horario: `${t.dia} ${t.hora} hs`, notes: `${CUPOS_SALON} lugares${salonesDe(t.cupos) > 1 ? ` · Salón ${sa}` : ""}`, activo: true });
    }
  }
  if (nuevos.length === 0) listo(volver, "Ya estaban todos los grupos creados.");
  const { error } = await supabase.from("academia_turmas").insert(nuevos);
  if (error) fallo(volver, `No se pudieron crear los grupos: ${error.message}`);
  listo(volver, `Listo: se crearon ${nuevos.length} grupos.`);
}

export async function cambiarActivoGrupo(id: string, activo: boolean, volver: string, _formData: FormData) {
  const supabase = await exigirEquipo();
  const { error } = await supabase.from("academia_turmas").update({ activo }).eq("id", id);
  if (error) fallo(volver, error.message);
  listo(volver, activo ? "Grupo activado." : "Grupo desactivado.");
}

// ---------------------------------------------------------------- cobros

export async function generarCobrosDelMes(volver: string, _formData: FormData) {
  const supabase = await exigirEquipo();
  const { data, error } = await supabase.rpc("admin_academia_generar_cobros");
  if (error) fallo(volver, error.message);
  const n = Number(data ?? 0);
  listo(volver, n > 0 ? `Se generaron ${n} cobros de este mes.` : "Los cobros de este mes ya estaban generados.");
}

export async function marcarPago(cobroId: string, volver: string, formData: FormData) {
  const supabase = await exigirEquipo();
  const metodo = texto(formData, "metodo");
  const { error } = await supabase.rpc("admin_academia_marcar_pago", { p_cobro_id: cobroId, p_metodo: metodo || null });
  if (error) fallo(volver, error.message);
  listo(volver, "Pago registrado.");
}

export async function desmarcarPago(cobroId: string, volver: string, _formData: FormData) {
  const supabase = await exigirEquipo();
  const { error } = await supabase.from("academia_cobros").update({ pagado_at: null, pago_metodo: null }).eq("id", cobroId);
  if (error) fallo(volver, error.message);
  listo(volver, "Pago desmarcado: el cobro vuelve a quedar pendiente.");
}

// ---------------------------------------------------------------- pagos por transferencia

// Aprueba un pago por transferencia (US$25): da el acceso y manda el email de bienvenida.
export async function aprobarPago(formData: FormData) {
  const volver = texto(formData, "volver") || "/panel/pagos";
  await exigirEquipo();
  const id = texto(formData, "id");
  if (!id) fallo(volver, "Falta el pago.");
  const r = await liberarPago(id, false);
  if (!r.ok) fallo(volver, r.error ?? "No se pudo aprobar.");
  listo(volver, `Pago aprobado: ${r.email} ya tiene acceso.`);
}

// El comprobante de un acceso liberado automáticamente está bien: sale de "para revisar".
export async function confirmarPago(formData: FormData) {
  const volver = texto(formData, "volver") || "/panel/pagos";
  await exigirEquipo();
  const id = texto(formData, "id");
  if (!id) fallo(volver, "Falta el pago.");
  await createAdminClient().from("pagos_manuales").update({ note: "ok" }).eq("id", id);
  listo(volver, "Pago confirmado.");
}

// Comprobante falso: se saca el acceso y el pago queda rechazado.
export async function revocarPago(formData: FormData) {
  const volver = texto(formData, "volver") || "/panel/pagos";
  await exigirEquipo();
  const id = texto(formData, "id");
  if (!id) fallo(volver, "Falta el pago.");
  const admin = createAdminClient();
  await admin.from("subscriptions").update({ status: "cancelled", refunded_at: new Date().toISOString() }).eq("hotmart_transaction", `manual:${id}`);
  await admin.from("pagos_manuales").update({ status: "rejected", reviewed_at: new Date().toISOString(), note: "revocado" }).eq("id", id);
  listo(volver, "Acceso quitado.");
}

export async function rechazarPago(formData: FormData) {
  const volver = texto(formData, "volver") || "/panel/pagos";
  await exigirEquipo();
  const id = texto(formData, "id");
  if (!id) fallo(volver, "Falta el pago.");
  const admin = createAdminClient();
  await admin.from("pagos_manuales").update({ status: "rejected", reviewed_at: new Date().toISOString() }).eq("id", id).eq("status", "pending");
  listo(volver, "Pago rechazado.");
}

// ---------------------------------------------------------------- inscripciones a la academia (página /academia)

// Aprueba una inscripción: crea (o reusa) la turma, da de alta al alumno y deja pagado el cobro del mes.
type Resultado = { ok: boolean; mensaje: string };

async function aprobarNucleo(id: string, monto?: number): Promise<Resultado> {
  if (!id) return { ok: false, mensaje: "Falta la inscripción." };
  const admin = createAdminClient();
  const { data: ins } = await admin.from("inscripciones_academia").select("*").eq("id", id).maybeSingle();
  if (!ins) return { ok: false, mensaje: "No encontramos la inscripción." };
  if (ins.status === "approved") return { ok: true, mensaje: "Esa inscripción ya estaba aprobada." };

  // Salón automático: por orden de inscripción, las primeras 10 van al Salón 1 y las siguientes 10 al Salón 2.
  // Si el salón que le toca ya está lleno (por aprobaciones fuera de orden), pasa al otro que tenga lugar.
  const turmaDef = turmaPorKey(ins.turma_key);
  const cupos = turmaDef?.cupos ?? CUPOS_SALON;
  const nSalones = salonesDe(cupos);
  let salon = 1;
  if (nSalones > 1) {
    const { data: vigentes } = await admin
      .from("inscripciones_academia")
      .select("id")
      .eq("turma_key", ins.turma_key)
      .neq("status", "rejected")
      .order("created_at", { ascending: true });
    const pos = Math.max(0, (vigentes ?? []).findIndex((v) => v.id === ins.id));
    salon = Math.min(nSalones, salonPorOrden(pos));
    const ocupacion = async (n: number) => {
      const { data: tt } = await admin.from("academia_turmas").select("id").eq("nome", labelSalon(ins.turma_label, n, cupos)).maybeSingle();
      if (!tt) return 0;
      const { count } = await admin.from("academia_alumnos").select("id", { count: "exact", head: true }).eq("turma_id", tt.id);
      return count ?? 0;
    };
    if ((await ocupacion(salon)) >= CUPOS_SALON) {
      for (let n = 1; n <= nSalones; n++) {
        if (n !== salon && (await ocupacion(n)) < CUPOS_SALON) {
          salon = n;
          break;
        }
      }
    }
  }
  const nombreTurma = labelSalon(ins.turma_label, salon, cupos);

  let turmaId: string | null = null;
  const { data: t0 } = await admin.from("academia_turmas").select("id").eq("nome", nombreTurma).maybeSingle();
  if (t0) turmaId = t0.id;
  else {
    const { data: t1 } = await admin.from("academia_turmas").insert({ nome: nombreTurma, horario: nombreTurma, activo: true }).select("id").single();
    turmaId = t1?.id ?? null;
  }

  const hoy = new Date().toLocaleDateString("sv-SE", { timeZone: "America/Asuncion" });
  // Vence el mismo día de su primera clase (ej.: arranca el miércoles 13/01 → paga todos los 13).
  const inicio = turmaDef ? fechaPrimeraClase(turmaDef, hoy) : hoy;
  const total = Number(ins.total_gs ?? ins.mensualidad_gs ?? 0);
  const pagado = monto === undefined || !Number.isFinite(monto) ? total : Math.max(0, Math.min(total, Math.round(monto)));
  const { data: alumno, error } = await admin
    .from("academia_alumnos")
    .insert({
      name: ins.nombre,
      phone: ins.phone,
      email: ins.email,
      plan_valor: ins.mensualidad_gs,
      dia_vencimento: Math.min(28, Number(inicio.slice(8, 10))),
      inicio,
      turma_id: turmaId,
      origen: "Inscripción web",
    })
    .select("id")
    .single();
  if (error || !alumno) return { ok: false, mensaje: `No se pudo crear el alumno${error ? `: ${error.message}` : ""}. Probá de nuevo.` };

  // Primer cobro: el mes de la primera clase (mensualidad + matrícula si la hubo), con lo que ya pagó.
  await admin.from("academia_cobros").upsert(
    {
      alumno_id: alumno.id,
      periodo: inicio.slice(0, 7),
      valor: total,
      vence_at: inicio,
      pagado_gs: pagado,
      pagado_at: pagado >= total ? new Date().toISOString() : null,
      pago_metodo: "Alias",
    },
    { onConflict: "alumno_id,periodo" },
  );
  await admin.from("inscripciones_academia").update({ status: "approved", reviewed_at: new Date().toISOString(), alumno_id: alumno.id }).eq("id", id);
  const falta = total - pagado;
  return {
    ok: true,
    mensaje: falta > 0 ? `${ins.nombre} aprobado en ${nombreTurma}. Pagó una seña: falta ${fmtGs(falta)}.` : `${ins.nombre} fue aprobado y ya está en ${nombreTurma}.`,
  };
}

export async function aprobarInscripcion(formData: FormData) {
  const volver = texto(formData, "volver") || "/panel/inscripciones";
  await exigirEquipo();
  const r = await aprobarNucleo(texto(formData, "id"));
  if (!r.ok) fallo(volver, r.mensaje);
  listo(volver, r.mensaje);
}

// Versiones "rápidas": responden sin recargar la página; la pantalla se actualiza sola al instante.
export async function aprobarInscripcionRapida(id: string, monto?: number): Promise<Resultado> {
  await exigirEquipo();
  const r = await aprobarNucleo(id, monto);
  if (r.ok) revalidatePath("/panel", "layout");
  return r;
}

export async function rechazarInscripcionRapida(id: string): Promise<Resultado> {
  await exigirEquipo();
  const { error } = await createAdminClient().from("inscripciones_academia").update({ status: "rejected", reviewed_at: new Date().toISOString() }).eq("id", id);
  if (error) return { ok: false, mensaje: `No se pudo rechazar: ${error.message}` };
  revalidatePath("/panel", "layout");
  return { ok: true, mensaje: "Inscripción rechazada: el lugar quedó libre." };
}

export async function rechazarInscripcion(formData: FormData) {
  const volver = texto(formData, "volver") || "/panel/inscripciones";
  await exigirEquipo();
  const id = texto(formData, "id");
  if (!id) fallo(volver, "Falta la inscripción.");
  await createAdminClient().from("inscripciones_academia").update({ status: "rejected", reviewed_at: new Date().toISOString() }).eq("id", id);
  listo(volver, "Inscripción rechazada: el lugar quedó libre.");
}

// ---------------------------------------------------------------- acciones rápidas (sin recargar la página)
// Devuelven { ok, mensaje }; la pantalla se actualiza sola en la misma respuesta (revalidatePath).

function refrescar(): void {
  revalidatePath("/panel", "layout");
}

export async function cambiarActivoRapido(id: string, activo: boolean): Promise<Resultado> {
  const supabase = await exigirEquipo();
  const { error } = await supabase.from("academia_alumnos").update({ activo, updated_at: new Date().toISOString() }).eq("id", id);
  if (error) return { ok: false, mensaje: error.message };
  refrescar();
  return { ok: true, mensaje: activo ? "Alumno activado." : "Alumno desactivado." };
}

// Pasa un alumno a otro grupo (o lo deja sin grupo).
export async function moverAlumnoGrupo(alumnoId: string, turmaId: string | null): Promise<Resultado> {
  const supabase = await exigirEquipo();
  const { error } = await supabase.from("academia_alumnos").update({ turma_id: turmaId || null, updated_at: new Date().toISOString() }).eq("id", alumnoId);
  if (error) return { ok: false, mensaje: `No se pudo mover: ${error.message}` };
  refrescar();
  return { ok: true, mensaje: "Grupo cambiado." };
}

// Pasa todos los alumnos de un grupo a otro (para juntar grupos de 1, 2 o 3 personas).
export async function moverGrupoCompleto(origenId: string, destinoId: string): Promise<Resultado> {
  const supabase = await exigirEquipo();
  if (!origenId || !destinoId || origenId === destinoId) return { ok: false, mensaje: "Elegí un grupo distinto." };
  const { data, error } = await supabase.from("academia_alumnos").update({ turma_id: destinoId, updated_at: new Date().toISOString() }).eq("turma_id", origenId).select("id");
  if (error) return { ok: false, mensaje: `No se pudo mover: ${error.message}` };
  refrescar();
  const n = data?.length ?? 0;
  return { ok: true, mensaje: n ? `Listo: ${n} ${n === 1 ? "alumno pasó" : "alumnos pasaron"} al otro grupo.` : "Ese grupo no tenía alumnos." };
}

// Registra un pago de un cobro. "sumar": se agrega a lo ya pagado (seña + resto). "reemplazar": fija el total pagado.
export async function registrarPagoRapido(cobroId: string, monto: number, metodo: string, modo: "sumar" | "reemplazar" = "sumar"): Promise<Resultado> {
  const supabase = await exigirEquipo();
  if (!Number.isFinite(monto) || monto < 0) return { ok: false, mensaje: "El monto no es válido." };
  const { data, error } = await supabase.rpc("admin_academia_registrar_pago", { p_cobro_id: cobroId, p_monto: Math.round(monto), p_metodo: metodo || null, p_reemplazar: modo === "reemplazar" });
  if (error) return { ok: false, mensaje: error.message.includes("function") ? "Falta correr supabase/academia-senas.sql en Supabase." : error.message };
  refrescar();
  const r = data as { pagado_gs: number; valor: number; pagado: boolean } | null;
  if (!r) return { ok: true, mensaje: "Pago registrado." };
  return { ok: true, mensaje: r.pagado ? "Pagado completo." : `Registrado. Falta ${fmtGs(Number(r.valor) - Number(r.pagado_gs))}.` };
}

export async function desmarcarPagoRapido(cobroId: string): Promise<Resultado> {
  const supabase = await exigirEquipo();
  const { error } = await supabase.from("academia_cobros").update({ pagado_at: null, pagado_gs: 0, pago_metodo: null }).eq("id", cobroId);
  if (error) return { ok: false, mensaje: error.message };
  refrescar();
  return { ok: true, mensaje: "Pago borrado: el cobro vuelve a pendiente." };
}

export async function generarCobrosRapido(): Promise<Resultado> {
  const supabase = await exigirEquipo();
  const { data, error } = await supabase.rpc("admin_academia_generar_cobros");
  if (error) return { ok: false, mensaje: error.message };
  refrescar();
  const n = Number(data ?? 0);
  return { ok: true, mensaje: n > 0 ? `Se generaron ${n} cobros.` : "Ya estaban todos generados." };
}

export async function cambiarActivoGrupoRapido(id: string, activo: boolean): Promise<Resultado> {
  const supabase = await exigirEquipo();
  const { error } = await supabase.from("academia_turmas").update({ activo }).eq("id", id);
  if (error) return { ok: false, mensaje: error.message };
  refrescar();
  return { ok: true, mensaje: activo ? "Grupo activado." : "Grupo desactivado." };
}

export async function crearGruposRapido(): Promise<Resultado> {
  const supabase = await exigirEquipo();
  const { data: existentes, error: e0 } = await supabase.from("academia_turmas").select("nome");
  if (e0) return { ok: false, mensaje: e0.message };
  const ya = new Set((existentes ?? []).map((g) => g.nome));
  const nuevos: { nome: string; horario: string; notes: string; activo: boolean }[] = [];
  for (const t of TURMAS) {
    for (let sa = 1; sa <= salonesDe(t.cupos); sa++) {
      const nome = labelSalon(t.label, sa, t.cupos);
      if (!ya.has(nome)) nuevos.push({ nome, horario: `${t.dia} ${t.hora} hs`, notes: `${CUPOS_SALON} lugares${salonesDe(t.cupos) > 1 ? ` · Salón ${sa}` : ""}`, activo: true });
    }
  }
  if (nuevos.length === 0) return { ok: true, mensaje: "Ya estaban todos los grupos creados." };
  const { error } = await supabase.from("academia_turmas").insert(nuevos);
  if (error) return { ok: false, mensaje: error.message };
  refrescar();
  return { ok: true, mensaje: `Se crearon ${nuevos.length} grupos.` };
}

// Marca o desmarca una inscripción "para revisar" (comprobante dudoso: hay que confirmar con el alumno cuánto pagó).
export async function marcarRevisarInscripcion(id: string, revisar: boolean): Promise<Resultado> {
  await exigirEquipo();
  const { error } = await createAdminClient().from("inscripciones_academia").update({ revisar }).eq("id", id);
  if (error) return { ok: false, mensaje: error.message };
  refrescar();
  return { ok: true, mensaje: revisar ? "Marcada para revisar." : "Listo, ya está revisada." };
}

// Borra para siempre una inscripción RECHAZADA (y su comprobante). Las aprobadas o pendientes no se pueden borrar desde acá.
export async function borrarInscripcionRechazada(id: string): Promise<Resultado> {
  await exigirEquipo();
  const admin = createAdminClient();
  const { data: fila, error: e1 } = await admin.from("inscripciones_academia").select("status, comprobante_path").eq("id", id).maybeSingle();
  if (e1) return { ok: false, mensaje: e1.message };
  if (!fila) return { ok: true, mensaje: "Ya estaba borrada." };
  if (fila.status !== "rejected") return { ok: false, mensaje: "Solo se pueden borrar inscripciones rechazadas." };
  const { error } = await admin.from("inscripciones_academia").delete().eq("id", id).eq("status", "rejected");
  if (error) return { ok: false, mensaje: `No se pudo borrar: ${error.message}` };
  if (fila.comprobante_path) await admin.storage.from("comprobantes").remove([fila.comprobante_path]);
  refrescar();
  return { ok: true, mensaje: "Inscripción borrada." };
}
