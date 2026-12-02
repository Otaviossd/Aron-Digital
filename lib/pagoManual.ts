import { createAdminClient } from "@/lib/supabase/admin";
import { sendWelcomeEmail } from "@/lib/email";
import { enviarCompraCapi } from "@/lib/metaCapi";

// Da el acceso de un pago por transferencia: crea la suscripción, corta el carrito abandonado,
// manda el email de bienvenida y avisa a la Meta. "auto" = liberado sin revisar (US$1); queda para revisar en el panel.
export async function liberarPago(id: string, auto: boolean): Promise<{ ok: boolean; email?: string; error?: string }> {
  const admin = createAdminClient();
  const { data: p } = await admin.from("pagos_manuales").select("*").eq("id", id).maybeSingle();
  if (!p) return { ok: false, error: "No se encontró el pago." };
  const ahora = new Date();
  const plan = p.plan === "trial" ? "trial" : "lifetime";
  const compra = {
    email: p.email,
    payer_email: p.email,
    hotmart_transaction: `manual:${p.id}`,
    plan,
    promo: p.plan === "promo",
    status: "active",
    purchased_at: ahora.toISOString(),
    access_until: null,
  };
  const montos = { gross_amount: p.amount_usd, currency: "USD", fee_amount: 0, producer_amount: p.amount_usd, coproducer_amount: 0, affiliate_amount: 0 };
  const guardar = (fila: Record<string, unknown>) =>
    admin.from("subscriptions").upsert(fila, { onConflict: "hotmart_transaction" }).select("id, welcome_sent_at").single();
  let { data: fila, error } = await guardar({ ...compra, ...montos });
  if (error && (error.code === "42703" || error.code === "PGRST204")) ({ data: fila, error } = await guardar(compra));
  if (error || !fila) return { ok: false, error: "No se pudo crear el acceso." };

  await admin.from("pagos_manuales").update({ status: "approved", reviewed_at: ahora.toISOString(), note: auto ? "auto" : "ok" }).eq("id", id);
  await admin.from("leads").update({ converted_at: ahora.toISOString() }).eq("email", p.email).is("converted_at", null);
  if (!fila.welcome_sent_at) {
    try {
      await sendWelcomeEmail({ to: p.email, plan });
      await admin.from("subscriptions").update({ welcome_sent_at: ahora.toISOString() }).eq("id", fila.id);
    } catch (e) {
      console.error("welcome manual", e);
    }
  }
  await enviarCompraCapi({ email: p.email, valor: Number(p.amount_usd), moneda: "USD", transaccion: `manual:${p.id}` }).catch((e) => console.error("meta capi", e));
  return { ok: true, email: p.email };
}
