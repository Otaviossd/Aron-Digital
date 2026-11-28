import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { enviarRecordatorioCobro } from "@/lib/academia";

function autorizado(request: NextRequest) {
  const secreto = process.env.CRON_SECRET;
  if (!secreto) return false;
  const a = Buffer.from(request.headers.get("authorization") ?? "");
  const b = Buffer.from(`Bearer ${secreto}`);
  return a.length === b.length && timingSafeEqual(a, b);
}

// Llamada cada hora (agregar a .github/workflows/cron-abandonados.yml). Hace 2 cosas, siempre en
// este orden: 1) genera los cobros del mes actual para los alumnos activos que todavía no lo
// tienen (seguro llamarla de nuevo: la unique constraint evita duplicar), 2) manda un recordatorio
// por email a quien tiene un cobro pendiente y todavía no recibió uno (una sola vez por cobro).
export async function GET(request: NextRequest) {
  if (!autorizado(request)) return NextResponse.json({ error: "no autorizado" }, { status: 401 });

  const admin = createAdminClient();

  const { error: errGenerar } = await admin.rpc("admin_academia_generar_cobros");
  if (errGenerar) return NextResponse.json({ error: errGenerar.message }, { status: 500 });

  const hoy = new Date().toLocaleDateString("sv-SE", { timeZone: "America/Asuncion" });
  const { data: pendientes, error } = await admin
    .from("academia_cobros")
    .select("id, valor, vence_at, alumno:academia_alumnos(name, email, activo)")
    .is("pagado_at", null)
    .is("recordatorio_enviado_at", null)
    .lte("vence_at", hoy)
    .limit(200);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  let enviados = 0;
  for (const c of pendientes ?? []) {
    const alumno = Array.isArray(c.alumno) ? c.alumno[0] : c.alumno;
    if (!alumno?.activo || !alumno.email) continue;
    const providerId = await enviarRecordatorioCobro({ email: alumno.email, nombre: alumno.name, valor: c.valor, venceAt: c.vence_at });
    if (providerId) {
      await admin.from("academia_cobros").update({ recordatorio_enviado_at: new Date().toISOString() }).eq("id", c.id);
      enviados++;
    }
  }

  return NextResponse.json({ revisados: pendientes?.length ?? 0, enviados });
}
