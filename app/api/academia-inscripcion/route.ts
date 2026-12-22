import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { matriculaDe, turmaPorKey } from "@/lib/turmas";
import { normalizarTelefono } from "@/lib/telefono";
import { enviarEventoCapi } from "@/lib/metaCapi";

const MAX = 6 * 1024 * 1024;
const TIPOS: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/heic": "heic", "application/pdf": "pdf" };

// Recibe la inscripción a una turma con el comprobante de la primera mensualidad. Queda "pendiente"
// hasta que el equipo la aprueba en el panel. Los montos los calcula el servidor, nunca el navegador.
export async function POST(req: Request) {
  const f = await req.formData().catch(() => null);
  if (!f) return NextResponse.json({ error: "Datos inválidos." }, { status: 400 });
  const nombre = String(f.get("nombre") ?? "").trim().slice(0, 120);
  const email = String(f.get("email") ?? "").trim().toLowerCase();
  const phoneRaw = String(f.get("phone") ?? "").trim().slice(0, 40);
  const turma = turmaPorKey(String(f.get("turma") ?? ""));
  const file = f.get("comprobante");
  if (nombre.length < 3) return NextResponse.json({ error: "Escribí tu nombre y apellido." }, { status: 400 });
  if (!/^\S+@\S+\.\S+$/.test(email)) return NextResponse.json({ error: "Revisá tu email." }, { status: 400 });
  if (phoneRaw.replace(/\D/g, "").length < 8) return NextResponse.json({ error: "Revisá tu WhatsApp." }, { status: 400 });
  if (!turma) return NextResponse.json({ error: "Elegí una turma." }, { status: 400 });
  if (!(file instanceof File) || file.size === 0) return NextResponse.json({ error: "Adjuntá el comprobante." }, { status: 400 });
  const ext = TIPOS[file.type];
  if (!ext) return NextResponse.json({ error: "El comprobante tiene que ser una imagen o un PDF." }, { status: 400 });
  if (file.size > MAX) return NextResponse.json({ error: "El archivo pesa más de 6 MB." }, { status: 400 });

  const admin = createAdminClient();
  const { data: ocupadas, error: eCupo } = await admin.from("inscripciones_academia").select("id, email").eq("turma_key", turma.key).in("status", ["pending", "approved"]);
  if (eCupo) {
    console.error("inscripcion cupos", eCupo);
    return NextResponse.json({ error: "No pudimos registrar tu inscripción. Probá de nuevo." }, { status: 500 });
  }
  if ((ocupadas ?? []).some((r) => r.email === email)) return NextResponse.json({ error: "Ya estás inscripto en esa turma." }, { status: 409 });
  if ((ocupadas ?? []).length >= turma.cupos) return NextResponse.json({ error: "agotado" }, { status: 409 });

  const path = `academia/${new Date().toISOString().slice(0, 10)}/${crypto.randomUUID()}.${ext}`;
  const up = await admin.storage.from("comprobantes").upload(path, Buffer.from(await file.arrayBuffer()), { contentType: file.type });
  if (up.error) {
    console.error("comprobante academia upload", up.error);
    return NextResponse.json({ error: "No pudimos subir el comprobante. Probá de nuevo." }, { status: 500 });
  }
  const matricula = matriculaDe();
  const { data: nueva, error } = await admin.from("inscripciones_academia").insert({
    nombre,
    email,
    phone: normalizarTelefono(phoneRaw) || phoneRaw,
    turma_key: turma.key,
    turma_label: turma.label,
    nivel: turma.nivel,
    mensualidad_gs: turma.mensualidad,
    matricula_gs: matricula,
    total_gs: turma.mensualidad + matricula,
    comprobante_path: path,
  }).select("id").single();
  if (error) {
    console.error("inscripcion academia insert", error);
    return NextResponse.json({ error: "No pudimos registrar tu inscripción. Probá de nuevo." }, { status: 500 });
  }
  // Compra para Meta (Conversions API), con el mismo id que dispara el pixel del navegador.
  const eventId = `academia:${nueva.id}`;
  const cookies = Object.fromEntries((req.headers.get("cookie") ?? "").split(/;\s*/).map((c) => c.split("=")).filter((x) => x.length >= 2).map(([k, ...v]) => [k, v.join("=")]));
  try {
    await enviarEventoCapi({
      evento: "Purchase",
      eventId,
      url: req.headers.get("referer") || "https://www.lanuevaolaacademy.com/academia",
      valor: turma.mensualidad + matricula,
      moneda: "PYG",
      email,
      telefono: normalizarTelefono(phoneRaw) || phoneRaw,
      nombre,
      ip: (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || null,
      userAgent: req.headers.get("user-agent"),
      fbp: cookies._fbp ?? null,
      fbc: cookies._fbc ?? null,
      contenido: turma.label,
    });
  } catch (e) {
    console.error("capi academia", e);
  }
  return NextResponse.json({ ok: true, id: nueva.id, eventId, total: turma.mensualidad + matricula });
}
