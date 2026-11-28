"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { normalizarTelefono } from "@/lib/telefono";

async function exigirAdmin() {
  const supabase = await createClient();
  const { data: ok } = await supabase.rpc("is_admin");
  if (ok !== true) throw new Error("No autorizado");
  return supabase;
}

const texto = (f: FormData, k: string) => {
  const v = f.get(k);
  return typeof v === "string" ? v.trim() : "";
};

function refrescar() {
  revalidatePath("/panel", "layout");
}

export async function guardarAlumno(formData: FormData) {
  const supabase = await exigirAdmin();
  const id = texto(formData, "id") || null;

  const name = texto(formData, "name");
  if (!name) throw new Error("Falta el nombre");

  const valorTexto = texto(formData, "plan_valor").replace(/[^\d]/g, "");
  const plan_valor = valorTexto ? parseInt(valorTexto, 10) : NaN;
  if (!Number.isFinite(plan_valor) || plan_valor < 0) throw new Error("Cuota mensual inválida");

  const dia = parseInt(texto(formData, "dia_vencimento") || "10", 10);
  const dia_vencimento = Number.isFinite(dia) && dia >= 1 && dia <= 28 ? dia : 10;

  const telCrudo = texto(formData, "phone");
  const telNormal = telCrudo ? normalizarTelefono(telCrudo) : null;
  if (telCrudo && !telNormal) throw new Error("Ese WhatsApp no parece válido (necesita el código de país, ej. +595...)");
  const phone = telNormal ? `+${telNormal}` : null;

  const email = texto(formData, "email").toLowerCase() || null;
  const notes = texto(formData, "notes") || null;
  const activo = formData.get("activo") === "on";
  const turma_id = texto(formData, "turma_id") || null;

  const fila = { name, phone, email, plan_valor, dia_vencimento, activo, notes, turma_id, updated_at: new Date().toISOString() };

  const { error } = id ? await supabase.from("academia_alumnos").update(fila).eq("id", id) : await supabase.from("academia_alumnos").insert(fila);
  if (error) throw new Error(error.message);

  refrescar();
}

// El último parámetro (FormData, sin usar) es para poder usar .bind(null, id, activo) como "action"
// de un <form>: Next.js exige que el parámetro que queda después del bind sea el FormData del envío.
export async function cambiarActivo(id: string, activo: boolean, _formData: FormData) {
  const supabase = await exigirAdmin();
  const { error } = await supabase.from("academia_alumnos").update({ activo, updated_at: new Date().toISOString() }).eq("id", id);
  if (error) throw new Error(error.message);
  refrescar();
}

export async function generarCobrosDelMes(_formData: FormData) {
  const supabase = await exigirAdmin();
  const { error } = await supabase.rpc("admin_academia_generar_cobros");
  if (error) throw new Error(error.message);
  refrescar();
}

export async function marcarPago(cobroId: string, formData: FormData) {
  const supabase = await exigirAdmin();
  const metodo = texto(formData, "metodo");
  const { error } = await supabase.rpc("admin_academia_marcar_pago", { p_cobro_id: cobroId, p_metodo: metodo || null });
  if (error) throw new Error(error.message);
  refrescar();
}

export async function desmarcarPago(cobroId: string, _formData: FormData) {
  const supabase = await exigirAdmin();
  const { error } = await supabase.from("academia_cobros").update({ pagado_at: null, pago_metodo: null }).eq("id", cobroId);
  if (error) throw new Error(error.message);
  refrescar();
}

export async function guardarTurma(formData: FormData) {
  const supabase = await exigirAdmin();
  const id = texto(formData, "id") || null;

  const nome = texto(formData, "nome");
  if (!nome) throw new Error("Falta el nombre de la turma");

  const data_inicio = texto(formData, "data_inicio") || null;
  const notes = texto(formData, "notes") || null;
  const activo = formData.get("activo") === "on";

  const fila = { nome, data_inicio, notes, activo };

  const { error } = id ? await supabase.from("academia_turmas").update(fila).eq("id", id) : await supabase.from("academia_turmas").insert(fila);
  if (error) throw new Error(error.message);

  refrescar();
}

export async function cambiarActivoTurma(id: string, activo: boolean, _formData: FormData) {
  const supabase = await exigirAdmin();
  const { error } = await supabase.from("academia_turmas").update({ activo }).eq("id", id);
  if (error) throw new Error(error.message);
  refrescar();
}
