"use client";

import { useState } from "react";
import { PAGO_TRANSFERENCIA } from "@/lib/config";
import { ui } from "@/lib/ui";
import { fbTrack } from "@/lib/metaPixel";

const fmtGs = (n: number) => `Gs ${n.toLocaleString("es-PY").replace(/,/g, ".")}`;

// Pago por transferencia en guaraníes: alias + QR, comprobante adjunto y "Ya pagué". El acceso se libera cuando el equipo aprueba el pago.
export default function PagoTransferencia({ plan, nombre, email, telefono, onVolver }: { plan: "trial" | "promo"; nombre: string; email: string; telefono: string; onVolver?: () => void }) {
  const [archivo, setArchivo] = useState<File | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState("");
  const [copiado, setCopiado] = useState(false);
  const [hecho, setHecho] = useState(false);
  const auto = plan === "trial";
  const monto = PAGO_TRANSFERENCIA.gs[plan];
  const usd = PAGO_TRANSFERENCIA.usd[plan];

  async function copiar() {
    try {
      await navigator.clipboard.writeText(PAGO_TRANSFERENCIA.alias);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2000);
    } catch {
      /* ignorar */
    }
  }

  async function enviar() {
    setError("");
    if (!archivo) return setError("Adjuntá el comprobante de la transferencia.");
    setEnviando(true);
    try {
      const fd = new FormData();
      fd.set("email", email);
      fd.set("name", nombre);
      fd.set("phone", telefono);
      fd.set("plan", plan);
      fd.set("comprobante", archivo);
      const r = await fetch("/api/pago-manual", { method: "POST", body: fd });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error || "No pudimos enviar el comprobante.");
      fbTrack("AddPaymentInfo", { value: usd, currency: "USD", content_name: plan === "trial" ? "Trial US$1" : "Promo US$25" });
      setHecho(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : "No pudimos enviar el comprobante.");
    }
    setEnviando(false);
  }

  if (hecho) {
    return (
      <div className="rounded-2xl border border-accent/40 bg-accent/[0.07] p-5 text-center">
        <p className="text-lg font-semibold">¡Listo, recibimos tu comprobante!</p>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          {auto ? (
            <>
              Tu acceso ya fue liberado y lo enviamos a <strong className="text-ink">{email}</strong>. Si no te llega en unos minutos (como máximo 2 horas), revisá la carpeta de spam.
            </>
          ) : (
            <>
              Vas a recibir el acceso total al curso en hasta 2 horas, en <strong className="text-ink">{email}</strong>. Revisá también la carpeta de spam.
            </>
          )}
        </p>
      </div>
    );
  }

  return (
    <div>
      <p className="mb-1 text-sm text-muted">Transferí exactamente</p>
      <p className="mb-4 text-3xl font-semibold tracking-tight">{fmtGs(monto)}</p>

      <div className="mb-4 grid gap-4 rounded-2xl border border-line bg-white/[0.03] p-4 sm:items-center">
        <div>
          <p className="text-xs text-faint">Alias</p>
          <p className="break-all text-lg font-semibold">{PAGO_TRANSFERENCIA.alias}</p>
          {PAGO_TRANSFERENCIA.titular && <p className="mt-1 text-xs text-muted">A nombre de {PAGO_TRANSFERENCIA.titular}</p>}
          <button type="button" onClick={copiar} className="mt-3 rounded-lg border border-line-strong px-3 py-1.5 text-xs font-medium hover:bg-white/5">
            {copiado ? "¡Copiado!" : "Copiar alias"}
          </button>
        </div>
        {PAGO_TRANSFERENCIA.qr && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={PAGO_TRANSFERENCIA.qr} alt="Código QR para pagar" width={160} height={160} className="mx-auto h-40 w-40 rounded-xl bg-white object-contain p-1" />
        )}
      </div>

      <label htmlFor="pt-archivo" className="mb-1.5 block text-xs font-medium text-muted">
        Adjuntá el comprobante
      </label>
      <input
        id="pt-archivo"
        type="file"
        accept="image/*,application/pdf"
        onChange={(e) => setArchivo(e.target.files?.[0] ?? null)}
        className={`${ui.campo} mb-2 file:mr-3 file:rounded-md file:border-0 file:bg-white/10 file:px-3 file:py-1 file:text-xs file:text-ink`}
      />
      <p className="mb-4 text-[11px] leading-relaxed text-faint">Adjuntá solo el comprobante y nada más: va a ser analizado antes de liberar tu acceso.</p>
      {error && <p className="mb-3 text-sm text-red-300">{error}</p>}
      <button type="button" onClick={enviar} disabled={enviando} className={`${ui.boton} w-full py-3.5 disabled:opacity-60`}>
        {enviando ? "Enviando…" : "Ya pagué"}
      </button>
      {onVolver && (
        <button type="button" onClick={onVolver} className="mt-3 w-full text-center text-xs text-faint underline underline-offset-2 hover:text-ink">
          Elegir otra forma de pago
        </button>
      )}
    </div>
  );
}
