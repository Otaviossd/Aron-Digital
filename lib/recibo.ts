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
};

export async function reciboDe(id: string): Promise<Recibo | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const { data } = await createAdminClient()
    .from("inscripciones_academia")
    .select("id, nombre, turma_key, turma_label, mensualidad_gs, matricula_gs, total_gs, status, reviewed_at, created_at")
    .eq("id", id)
    .maybeSingle();
  if (!data || data.status !== "approved") return null;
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
  };
}
