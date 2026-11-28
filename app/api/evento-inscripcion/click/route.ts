import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { EVENTO } from "@/lib/config";

// Marca que la persona clickeó "Entrar al grupo" (no confirma que entró, solo el click). Sirve para
// el panel de admin saber cuántos de los inscritos efectivamente fueron hacia el WhatsApp.
export async function POST(request: NextRequest) {
  let body: { email?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: true });
  }
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  if (!email) return NextResponse.json({ ok: true });

  try {
    const admin = createAdminClient();
    await admin
      .from("inscripciones_evento")
      .update({ whatsapp_click_at: new Date().toISOString() })
      .eq("evento", EVENTO.slug)
      .eq("email", email)
      .is("whatsapp_click_at", null);
  } catch (err) {
    console.error("evento click error", err);
  }
  return NextResponse.json({ ok: true });
}
