import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { normalizarTelefono } from "@/lib/telefono";
import { EVENTO } from "@/lib/config";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

// Inscripción a la clase gratuita presencial (nombre + email + WhatsApp, los 3 obligatorios).
// A diferencia de /api/leads, acá el teléfono es requerido: sin un WhatsApp válido no hay forma de
// avisar nada del evento. Responde siempre con el mismo shape para no filtrar si ya estaba anotado.
// OJO: no confundir con /api/evento (ese es el de Rastreo.tsx, para el registro de visitas/funil).
export async function POST(request: NextRequest) {
  let body: { name?: unknown; email?: unknown; phone?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: "body" }, { status: 400 });
  }

  const name = typeof body.name === "string" ? body.name.trim().slice(0, 120) : "";
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const telNormal = typeof body.phone === "string" ? normalizarTelefono(body.phone) : null;

  if (!name) return NextResponse.json({ ok: false, error: "name" }, { status: 400 });
  if (!EMAIL_RE.test(email) || email.length > 254) return NextResponse.json({ ok: false, error: "email" }, { status: 400 });
  if (!telNormal) return NextResponse.json({ ok: false, error: "phone" }, { status: 400 });
  const phone = `+${telNormal}`;

  try {
    const admin = createAdminClient();
    // Mismo WhatsApp ya inscrito (con otro email): no se crea una fila nueva, se queda la original.
    const { data: yaEsta } = await admin.from("inscripciones_evento").select("id").eq("evento", EVENTO.slug).eq("phone", phone).limit(1);
    if (!yaEsta || yaEsta.length === 0) {
      const { error } = await admin
        .from("inscripciones_evento")
        .upsert({ evento: EVENTO.slug, name, email, phone }, { onConflict: "evento,email" });
      if (error) throw error;
    }
  } catch (err) {
    console.error("evento-inscripcion error", err);
    return NextResponse.json({ ok: false, error: "server" }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
