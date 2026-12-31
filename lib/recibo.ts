import { createAdminClient } from "@/lib/supabase/admin";
import { primeraClase, turmaPorKey } from "@/lib/turmas";

// Datos del recibo de una inscripción aprobada. Solo existe si el equipo ya confirmó el pago.
export type Recibo = {
  numero: string;
  fecha: string;
  nombre: string;
  turma: string;
  primeraClase: string | null;
  mensualidad: number;
  matricula: number;
  total: number;
  pagado: number; // lo que pagó de verdad (si fue una seña, menos que el total)
  saldo: number;
  venceSaldo: string | null;
};

export async function reciboDe(id: string): Promise<Recibo | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const { data } = await createAdminClient()
    .from("inscripciones_academia")
    .select("id, nombre, turma_key, turma_label, mensualidad_gs, matricula_gs, total_gs, status, reviewed_at, created_at, alumno_id")
    .eq("id", id)
    .maybeSingle();
  if (!data || data.status !== "approved") return null;
  // Lo pagado sale del primer cobro del alumno (puede ser solo una seña).
  let pagado = data.total_gs;
  let venceSaldo: string | null = null;
  if (data.alumno_id) {
    const { data: c } = await createAdminClient()
      .from("academia_cobros")
      .select("valor, pagado_gs, pagado_at, vence_at")
      .eq("alumno_id", data.alumno_id)
      .order("periodo")
      .limit(1)
      .maybeSingle();
    if (c && !c.pagado_at) {
      pagado = Number(c.pagado_gs);
      venceSaldo = new Date(`${c.vence_at}T12:00:00`).toLocaleDateString("es-PY", { day: "2-digit", month: "2-digit" });
    }
  }
  const t = turmaPorKey(data.turma_key);
  const pc = t ? primeraClase(t) : null;
  const f = new Date(data.reviewed_at ?? data.created_at);
  return {
    numero: `LNO-${data.id.slice(0, 6).toUpperCase()}`,
    fecha: f.toLocaleDateString("es-PY", { timeZone: "America/Asuncion", day: "2-digit", month: "2-digit", year: "numeric" }),
    nombre: data.nombre,
    turma: data.turma_label,
    primeraClase: pc && t ? `${pc.texto}, ${t.hora} hs` : null,
    mensualidad: data.mensualidad_gs,
    matricula: data.matricula_gs,
    total: data.total_gs,
    pagado,
    saldo: Math.max(0, data.total_gs - pagado),
    venceSaldo,
  };
}
