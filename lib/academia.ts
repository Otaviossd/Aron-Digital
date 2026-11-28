import { Resend } from "resend";
import { createAdminClient } from "@/lib/supabase/admin";
import { ACADEMIA_ALIAS_PAGO, BRAND } from "@/lib/config";
import { ASUNTO_COBRO, htmlCobro } from "@/lib/emails/cobro";

// Envía el recordatorio de cuota por email (si el alumno tiene email cargado y Resend está
// configurado). No es un cobro automático: solo avisa. El registro queda en email_log, igual que
// el resto de los envíos del sitio.
export async function enviarRecordatorioCobro(params: { email: string; nombre: string; valor: number; venceAt: string }) {
  const from = process.env.EMAIL_FROM_MARKETING ?? process.env.EMAIL_FROM;
  if (!process.env.RESEND_API_KEY || !from) return null;

  const admin = createAdminClient();
  const valorTexto = `Gs. ${Math.round(params.valor).toLocaleString("es-PY")}`;
  const vencimientoTexto = new Date(`${params.venceAt}T00:00:00-03:00`).toLocaleDateString("es-PY", {
    day: "2-digit",
    month: "long",
  });

  const registrar = async (fila: { status: "sent" | "failed"; provider_id?: string | null; error?: string | null }) => {
    try {
      await admin.from("email_log").insert({ to_email: params.email, kind: "academia_cobro", subject: ASUNTO_COBRO, ...fila });
    } catch {
      /* el registro nunca derruba el envío */
    }
  };

  try {
    const resend = new Resend(process.env.RESEND_API_KEY);
    const { data, error } = await resend.emails.send({
      from,
      to: params.email,
      subject: ASUNTO_COBRO,
      html: htmlCobro({ nombre: params.nombre, valorTexto, vencimientoTexto, alias: ACADEMIA_ALIAS_PAGO, marca: BRAND }),
    });
    if (error) throw new Error(`Resend error: ${error.message}`);
    await registrar({ status: "sent", provider_id: data?.id ?? null });
    return data?.id ?? null;
  } catch (err) {
    console.error("recordatorio de cobro falló", err);
    await registrar({ status: "failed", error: err instanceof Error ? err.message.slice(0, 300) : "error" });
    return null;
  }
}
