"use client";

import { useState } from "react";
import { PRECIOS_GS, gs, linkWhatsAppVenta } from "@/lib/config";
import { enviarEvento } from "@/components/Rastreo";
import { fbTrack } from "@/lib/metaPixel";
import { ui } from "@/lib/ui";

type Plan = "anual" | "vitalicio" | "completo";

const PLANES: { id: Plan; sub: string; etiqueta?: string; incluye: string[] }[] = [
  {
    id: "completo",
    sub: "El curso para siempre + el módulo de redes",
    etiqueta: "Lo que más vale la pena",
    incluye: [
      "Acceso para siempre a todo el curso",
      "Módulo «Cómo crecer en redes sociales como barbero»",
      "Todas las actualizaciones y clases nuevas",
      "Los 2 bonos incluidos",
      "Pagás una sola vez",
    ],
  },
  {
    id: "vitalicio",
    sub: "El curso para siempre",
    incluye: ["Acceso para siempre", "Todas las actualizaciones y clases nuevas", "Los 2 bonos incluidos", "Pagás una sola vez"],
  },
  {
    id: "anual",
    sub: "12 meses desde tu compra",
    incluye: ["Acceso por 12 meses", "Clases nuevas durante ese año", "Los 2 bonos incluidos", "Pagás una sola vez"],
  },
];

// Venta por WhatsApp: la persona elige el plan y abre el chat con el mensaje listo. El pago es por transferencia y el acceso se libera a mano.
export default function OfertaWhatsApp() {
  const [eleccion, setEleccion] = useState<Plan>("completo");
  const ahorro = PRECIOS_GS.completo.antes - PRECIOS_GS.completo.valor;

  return (
    <div id="comprar" className="cristal scroll-mt-8 rounded-3xl p-6 sm:p-8">
      <h3 className="mb-2 text-2xl font-semibold tracking-tight">Elegí cómo entrar</h3>
      <p className="mb-6 text-sm text-muted">Pago único en guaraníes. Sin mensualidades. Te atendemos por WhatsApp y te activamos el acceso.</p>

      <div role="radiogroup" aria-label="Elegí tu acceso" className="space-y-3">
        {PLANES.map((o) => {
          const activa = eleccion === o.id;
          return (
            <button
              key={o.id}
              type="button"
              role="radio"
              aria-checked={activa}
              onClick={() => setEleccion(o.id)}
              className={`relative w-full rounded-2xl border p-5 text-left transition ${
                activa ? "border-accent/60 bg-accent/[0.08] shadow-[0_0_50px_-20px_rgba(57,255,126,.7)]" : "border-line bg-white/[0.03] hover:border-line-strong"
              }`}
            >
              {o.etiqueta && <span className="mb-3 inline-flex rounded-full bg-accent px-3 py-1 text-[11px] font-semibold text-black">{o.etiqueta}</span>}
              <span className="flex items-start justify-between gap-4">
                <span>
                  <span className="block font-medium tracking-tight">{PRECIOS_GS[o.id].nombre}</span>
                  <span className="mt-0.5 block text-xs text-faint">{o.sub}</span>
                </span>
                <span className="flex shrink-0 items-center gap-3">
                  <span className="text-right">
                    <span className="block text-2xl font-semibold tracking-tight">{gs(PRECIOS_GS[o.id].valor)}</span>
                    {o.id === "completo" && <span className="block text-xs text-faint line-through">{gs(PRECIOS_GS.completo.antes)}</span>}
                  </span>
                  <span aria-hidden="true" className={`flex h-5 w-5 items-center justify-center rounded-full border ${activa ? "border-accent bg-accent" : "border-line-strong"}`}>
                    {activa && <span className="h-2 w-2 rounded-full bg-black" />}
                  </span>
                </span>
              </span>
              <ul className="mt-4 space-y-1.5">
                {o.incluye.map((x) => (
                  <li key={x} className="flex items-start gap-2 text-sm text-muted">
                    <svg viewBox="0 0 24 24" className="mt-0.5 h-4 w-4 shrink-0 text-accent" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M5 12.5l4.5 4.5L19 7.5" />
                    </svg>
                    {x}
                  </li>
                ))}
              </ul>
            </button>
          );
        })}
      </div>

      <p className="mt-4 rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3 text-xs leading-relaxed text-muted">
        Con el plan completo <strong className="text-ink">ahorrás {gs(ahorro)}</strong>: tenés el curso para siempre y el módulo para crecer en redes sociales, por solo {gs(PRECIOS_GS.completo.valor - PRECIOS_GS.vitalicio.valor)} más que el vitalicio.
      </p>

      <a
        href={linkWhatsAppVenta(eleccion)}
        target="_blank"
        rel="noreferrer"
        onClick={() => {
          enviarEvento("/ventas-completa", "checkout");
          fbTrack("Lead", { content_name: `WhatsApp ${eleccion}`, value: PRECIOS_GS[eleccion].valor, currency: "PYG" });
        }}
        className={`${ui.boton} mt-5 w-full py-3.5`}
      >
        Pedir por WhatsApp · {gs(PRECIOS_GS[eleccion].valor)}
      </a>
      <p className="mt-4 text-xs leading-relaxed text-faint">Pagás por transferencia y te activamos el acceso por email. Reembolso disponible durante los primeros 7 días.</p>
    </div>
  );
}
