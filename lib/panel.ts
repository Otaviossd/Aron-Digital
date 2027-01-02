import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { ACADEMIA_ALIAS_PAGO, ACADEMIA_INSCRIPCION_PAGO, BRAND, EVENTO, SABADO, WHATSAPP_EVENTO_GRUPO1_URL, WHATSAPP_EVENTO_SABADO_URL, WHATSAPP_EVENTO_URL } from "@/lib/config";

// Utilidades del panel de la Academia (/panel). Todo en hora de Paraguay.

const TZ = "America/Asuncion";

export const hoyPY = () => new Date().toLocaleDateString("sv-SE", { timeZone: TZ });
export const periodoActual = () => hoyPY().slice(0, 7);

export const fmtGs = (n: number | null | undefined) => `Gs. ${Math.round(Number(n ?? 0)).toLocaleString("es-PY")}`;
export const fmtNum = (n: number | null | undefined) => Math.round(Number(n ?? 0)).toLocaleString("es-PY");
export const fmtPct = (a: number, b: number) => (b > 0 ? `${Math.round((a / b) * 100)}%` : "—");

// "2026-11-28" → "28/11/2026". Fechas sin hora: se leen como fecha local, sin correr de día.
export const fmtFecha = (f: string | null | undefined) => (f ? new Date(`${f.slice(0, 10)}T12:00:00`).toLocaleDateString("es-PY") : "—");
export const fmtFechaHora = (iso: string | null | undefined) =>
  iso ? new Date(iso).toLocaleString("es-PY", { timeZone: TZ, day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : "—";
export const fmtPeriodo = (p: string, corto = false) => {
  const [y, m] = p.split("-").map(Number);
  const t = new Date(y, m - 1, 15).toLocaleDateString("es-PY", corto ? { month: "short", year: "2-digit" } : { month: "long", year: "numeric" });
  return t.charAt(0).toUpperCase() + t.slice(1);
};

export const diasHasta = (fecha: string) => Math.round((new Date(`${fecha}T12:00:00`).getTime() - new Date(`${hoyPY()}T12:00:00`).getTime()) / 86400000);

export const primerNombre = (n: string) => n.trim().split(/\s+/)[0] ?? n;

// Link de WhatsApp con mensaje listo. null si el número no tiene dígitos suficientes.
export function waLink(phone: string | null | undefined, texto?: string) {
  let d = (phone ?? "").replace(/\D/g, "").replace(/^00/, "");
  if (d.length < 8) return null;
  // Números guardados sin código de país: se deduce por el largo y el formato.
  if (d.startsWith("54") && !d.startsWith("549") && d.length === 12) d = `549${d.slice(2)}`; // Argentina sin el 9 del celular
  else if (d.startsWith("0") && d.length === 10) d = `595${d.slice(1)}`; // Paraguay: 0983 911 672
  else if (d.startsWith("0") && d.length === 11) d = `549${d.slice(1)}`; // Argentina: 011 2581 9476
  else if (d.length === 9 && d.startsWith("9")) d = `595${d}`; // Paraguay sin el 0
  else if (d.length === 10 && !d.startsWith("0")) d = `549${d}`; // Argentina: 11 2581 9476
  else if (d.length === 11 && d[2] === "9") d = `55${d}`; // Brasil: 45 9 9999 9999
  const digitos = d;
  return `https://wa.me/${digitos}${texto ? `?text=${encodeURIComponent(texto)}` : ""}`;
}

export function mensajeCobro(c: { nombre: string; periodo: string; valor: number; vence_at: string; pagado?: number }) {
  const vencido = c.vence_at < hoyPY();
  const alias = ` al alias ${ACADEMIA_ALIAS_PAGO || `${ACADEMIA_INSCRIPCION_PAGO.alias} (${ACADEMIA_INSCRIPCION_PAGO.titular})`}`;
  const pagado = Number(c.pagado ?? 0);
  if (pagado > 0) {
    const falta = Math.max(0, c.valor - pagado);
    return `Hola ${primerNombre(c.nombre)}! Te escribimos de ${BRAND}. Recibimos tu seña de ${fmtGs(pagado)} para ${fmtPeriodo(c.periodo).toLowerCase()}, ¡gracias! Te queda por pagar ${fmtGs(falta)}, que ${vencido ? "venció" : "vence"} el ${fmtFecha(c.vence_at)}. Podés pagar por transferencia${alias} y mandarnos el comprobante por acá.`;
  }
  return `Hola ${primerNombre(c.nombre)}! Te escribimos de ${BRAND}. La cuota de ${fmtPeriodo(c.periodo).toLowerCase()} (${fmtGs(c.valor)}) ${vencido ? "venció" : "vence"} el ${fmtFecha(c.vence_at)}. Podés pagar por transferencia${alias} y mandarnos el comprobante por acá. ¡Gracias!`;
}

export function mensajeInvitacionGrupo(nombre: string, grupo: number = 2) {
  if (grupo === 3) {
    return `Hola ${primerNombre(nombre)}! Te anotaste para la clase gratis de barbería del ${SABADO.fechaTexto.toLowerCase()} a las ${SABADO.horaTexto} en ${EVENTO.lugar}. Entrá al grupo de WhatsApp para recibir la ubicación y las novedades. Acordate: el sorteo de máquinas es solo para quienes estén presentes en la clase. ${WHATSAPP_EVENTO_SABADO_URL}`;
  }
  return `Hola ${primerNombre(nombre)}! Te anotaste para la clase gratis de barbería del ${EVENTO.fechaTexto.toLowerCase()} a las ${EVENTO.horaTexto} en ${EVENTO.lugar}. Entrá al grupo de WhatsApp para recibir la ubicación y las novedades. Acordate: el sorteo de máquinas es solo para quienes estén presentes en la clase. ${grupo === 1 ? WHATSAPP_EVENTO_GRUPO1_URL : WHATSAPP_EVENTO_URL}`;
}

// Texto de búsqueda seguro para los filtros .or()/.ilike() de PostgREST.
export const limpiarBusqueda = (q: string | undefined) => (q ?? "").replace(/[%,()*\\"']/g, " ").replace(/\s+/g, " ").trim().slice(0, 60);

export const uno = <T,>(x: T | T[] | null | undefined): T | null => (Array.isArray(x) ? (x[0] ?? null) : (x ?? null));

export type Rol = "admin" | "secretaria";

// Sesión del panel, compartida entre el layout y la página en el mismo request.
export const sesionPanel = cache(async () => {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  const { data: esAdmin } = await supabase.rpc("is_admin");
  if (esAdmin !== true) return null;
  const { data: full, error } = await supabase.rpc("is_admin_full");
  const rol: Rol = error || full === true ? "admin" : "secretaria";
  return { supabase, email: user.email ?? "", rol };
});

export const ETIQUETA_ROL: Record<Rol, string> = { admin: "Admin", secretaria: "Secretaría" };

export const ORIGENES = ["Clase gratis", "Instagram", "Indicación", "Curso online", "WhatsApp", "Otro"] as const;

// Tipos de las tablas de la academia (supabase/panel.sql).
export type Grupo = {
  id: string;
  nome: string;
  data_inicio: string | null;
  horario: string | null;
  activo: boolean;
  notes: string | null;
  alumnos_total: number;
  alumnos_activos: number;
  facturacion_esperada: number;
  cobrado_periodo: number;
  atrasados: number;
};

export type ResumenAcademia = {
  activos: number;
  inactivos: number;
  facturacion_esperada: number;
  cobrado_periodo: number;
  pendiente_periodo: number;
  atrasados: number;
  atrasados_total: number;
  deuda_total: number;
  con_saldo?: number;
  saldo_total?: number;
  cobros_generados: number;
  nuevos_30d: number;
  de_clase_gratis: number;
};

export type ResumenEvento = {
  inscritos: number;
  entraron_whatsapp: number;
  no_entraron: number;
  hoy: number;
  ultimos_7d: number;
  por_dia: { dia: string; inscritos: number }[];
};

export type FunilPagina = {
  visitantes: number;
  vistas: number;
  visitantes_hoy: number;
  origenes: { origen: string; visitantes: number; registros: number }[];
  por_dia: { dia: string; visitantes: number }[];
};

export type Params = Record<string, string | undefined>;

// searchParams de Next (string | string[]) → solo el primer valor de cada clave.
export function leerParams(sp: Record<string, string | string[] | undefined>): Params {
  const r: Params = {};
  for (const [k, v] of Object.entries(sp)) r[k] = Array.isArray(v) ? v[0] : v;
  return r;
}

// Construye un link del panel manteniendo los filtros actuales y cambiando algunos.
export function conParams(base: string, actuales: Record<string, string | undefined>, cambios: Record<string, string | undefined | null>) {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries({ ...actuales, ...cambios })) if (v) sp.set(k, v);
  const qs = sp.toString();
  return qs ? `${base}?${qs}` : base;
}
