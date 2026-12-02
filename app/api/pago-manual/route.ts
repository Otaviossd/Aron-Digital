import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { PAGO_TRANSFERENCIA } from "@/lib/config";

export const runtime = "nodejs";

const MAX = 6 * 1024 * 1024;
const TIPOS: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/heic": "heic", "application/pdf": "pdf" };

// Recibe el comprobante de una transferencia y deja el pago "pendiente" hasta que el equipo lo apruebe en el panel.
export async function POST(req: Request) {
  const f = await req.formData().catch(() => null);
  if (!f) return NextResponse.json({ error: "Datos inválidos." }, { status: 400 });
  const email = String(f.get("email") ?? "").trim().toLowerCase();
  const name = String(f.get("name") ?? "").trim().slice(0, 120);
  const phone = String(f.get("phone") ?? "").trim().slice(0, 40);
  const plan = String(f.get("plan") ?? "");
  const file = f.get("comprobante");
  if (!/^\S+@\S+\.\S+$/.test(email)) return NextResponse.json({ error: "Revisá tu email." }, { status: 400 });
  if (plan !== "trial" && plan !== "promo") return NextResponse.json({ error: "Plan inválido." }, { status: 400 });
  if (!(file instanceof File) || file.size === 0) return NextResponse.json({ error: "Adjuntá el comprobante." }, { status: 400 });
  const ext = TIPOS[file.type];
  if (!ext) return NextResponse.json({ error: "El comprobante tiene que ser una imagen o un PDF." }, { status: 400 });
  if (file.size > MAX) return NextResponse.json({ error: "El archivo pesa más de 6 MB." }, { status: 400 });

  const admin = createAdminClient();
  const path = `${new Date().toISOString().slice(0, 10)}/${crypto.randomUUID()}.${ext}`;
  const up = await admin.storage.from("comprobantes").upload(path, Buffer.from(await file.arrayBuffer()), { contentType: file.type });
  if (up.error) {
    console.error("comprobante upload", up.error);
    return NextResponse.json({ error: "No pudimos subir el comprobante. Probá de nuevo." }, { status: 500 });
  }
  const { error } = await admin.from("pagos_manuales").insert({
    email,
    name: name || null,
    phone: phone || null,
    plan,
    amount_gs: PAGO_TRANSFERENCIA.gs[plan],
    amount_usd: PAGO_TRANSFERENCIA.usd[plan],
    comprobante_path: path,
  });
  if (error) {
    console.error("pago manual insert", error);
    return NextResponse.json({ error: "No pudimos registrar el pago. Probá de nuevo." }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
