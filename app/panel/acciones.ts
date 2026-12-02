"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { normalizarTelefono } from "@/lib/telefono";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendWelcomeEmail } from "@/lib/email";
import { enviarCompraCapi } from "@/lib/metaCapi";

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

  const dia = parseInt(texto(formData, "dia_vencimento") || "10", 10);
  const dia_vencimento = Number.isFinite(dia) && dia >= 1 && dia <= 28 ? dia : 10;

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
    turma_id: texto(formData, "turma_id") || null,
    origen: texto(formData, "origen") || null,
    notes: texto(formData, "notes") || null,
    activo: formData.get("activo") === "on",
    updated_at: new Date().toISOString(),
  };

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

// Aprueba un pago por transferencia: crea el acceso, corta el carrito abandonado, manda el email de bienvenida y avisa a la Meta.
export async function aprobarPago(formData: FormData) {
  const volver = texto(formData, "volver") || "/panel/pagos";
  await exigirEquipo();
  const id = texto(formData, "id");
  if (!id) fallo(volver, "Falta el pago.");
  const admin = createAdminClient();
  const { data: p } = await admin.from("pagos_manuales").select("*").eq("id", id).maybeSingle();
  if (!p) fallo(volver, "No se encontró el pago.");
  if (p.status === "approved") listo(volver, "Ese pago ya estaba aprobado.");

  const ahora = new Date();
  const plan = p.plan === "trial" ? "trial" : "lifetime";
  const compra = {
    email: p.email,
    payer_email: p.email,
    hotmart_transaction: `manual:${p.id}`,
    plan,
    promo: p.plan === "promo",
    status: "active",
    purchased_at: ahora.toISOString(),
    access_until: null,
  };
  const montos = { gross_amount: p.amount_usd, currency: "USD", fee_amount: 0, producer_amount: p.amount_usd, coproducer_amount: 0, affiliate_amount: 0 };
  const guardar = (fila: Record<string, unknown>) =>
    admin.from("subscriptions").upsert(fila, { onConflict: "hotmart_transaction" }).select("id, welcome_sent_at").single();
  let { data: fila, error } = await guardar({ ...compra, ...montos });
  if (error && (error.code === "42703" || error.code === "PGRST204")) ({ data: fila, error } = await guardar(compra));
  if (error || !fila) fallo(volver, "No se pudo crear el acceso.");

  await admin.from("pagos_manuales").update({ status: "approved", reviewed_at: ahora.toISOString() }).eq("id", id);
  await admin.from("leads").update({ converted_at: ahora.toISOString() }).eq("email", p.email).is("converted_at", null);

  if (!fila.welcome_sent_at) {
    try {
      await sendWelcomeEmail({ to: p.email, plan });
      await admin.from("subscriptions").update({ welcome_sent_at: ahora.toISOString() }).eq("id", fila.id);
    } catch (e) {
      console.error("welcome manual", e);
    }
  }
  await enviarCompraCapi({ email: p.email, valor: Number(p.amount_usd), moneda: "USD", transaccion: `manual:${p.id}` }).catch((e) => console.error("meta capi", e));
  listo(volver, `Pago aprobado: ${p.email} ya tiene acceso.`);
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
