import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { normalizarTelefono } from "@/lib/telefono";
import { EVENTO, SABADO } from "@/lib/config";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

// Inscripción a la clase gratuita presencial (nombre + email + WhatsApp, los 3 obligatorios).
// A diferencia de /api/leads, acá el teléfono es requerido: sin un WhatsApp válido no hay forma de
// avisar nada del evento. Responde siempre con el mismo shape para no filtrar si ya estaba anotado.
// OJO: no confundir con /api/evento (ese es el de Rastreo.tsx, para el registro de visitas/funil).
export async function POST(request: NextRequest) {
  let body: { name?: unknown; email?: unknown; phone?: unknown; sesion?: unknown };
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

  const sabado = body.sesion === "sabado";

  try {
    const admin = createAdminClient();
    const ultimos9 = telNormal.slice(-9);

    if (sabado) {
      // La tanda del sábado es solo para gente nueva: quien ya está en una tanda del domingo (grupo 1 o 2),
      // por el mismo email o el mismo WhatsApp (últimos 9 dígitos), no puede anotarse de nuevo.
      const [porEmail, porTel] = await Promise.all([
        admin.from("inscripciones_evento").select("id, grupo").eq("evento", EVENTO.slug).eq("email", email).limit(5),
        admin.from("inscripciones_evento").select("id, grupo").eq("evento", EVENTO.slug).ilike("phone", `%${ultimos9}`).limit(5),
      ]);
      if (porEmail.error) throw porEmail.error;
      if (porTel.error) throw porTel.error;
      const previas = [...(porEmail.data ?? []), ...(porTel.data ?? [])] as { id: string; grupo: number | null }[];
      if (previas.some((p) => p.grupo !== SABADO.grupo)) {
        return NextResponse.json({ ok: false, error: "ya_inscrito" }, { status: 409 });
      }
      // Ya estaba en el sábado: no se duplica, se le vuelve a mostrar el link del grupo.
      if (previas.length === 0) {
        const { error } = await admin
          .from("inscripciones_evento")
          .upsert({ evento: EVENTO.slug, name, email, phone, grupo: SABADO.grupo }, { onConflict: "evento,email" });
        if (error) throw error;
      }
    } else {
      // Mismo WhatsApp ya inscrito (con otro email): no se crea una fila nueva, se queda la original.
      const { data: yaEsta } = await admin.from("inscripciones_evento").select("id").eq("evento", EVENTO.slug).eq("phone", phone).limit(1);
      if (!yaEsta || yaEsta.length === 0) {
        const { error } = await admin
          .from("inscripciones_evento")
          .upsert({ evento: EVENTO.slug, name, email, phone }, { onConflict: "evento,email" });
        if (error) throw error;
      }
    }
  } catch (err) {
    console.error("evento-inscripcion error", err);
    return NextResponse.json({ ok: false, error: "server" }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
