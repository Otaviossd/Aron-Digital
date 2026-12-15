"use client";

import { useState } from "react";
import { enviarEvento } from "@/components/Rastreo";
import { fbTrack } from "@/lib/metaPixel";
import { EVENTO, WHATSAPP_EVENTO_SABADO_URL, WHATSAPP_EVENTO_URL } from "@/lib/config";

type Estado = "idle" | "enviando" | "listo" | "error";

// compacto: sin etiquetas visibles (los placeholders las reemplazan) y campos más bajos, para que el
// formulario entre junto con el título en una sola pantalla (hero de la página).
export default function FormEvento({ id = "evt", compacto = false, sabado = false }: { id?: string; compacto?: boolean; sabado?: boolean }) {
  const etiqueta = compacto ? "sr-only" : "mb-2 block text-xs font-medium text-muted";
  const campo = `w-full rounded-xl border border-white/15 bg-black/50 ${compacto ? "px-4 py-3" : "px-4 py-3.5"} text-base text-ink outline-none transition placeholder:text-faint focus:border-accent/70 focus:shadow-[0_0_0_4px_color-mix(in_srgb,var(--accent)_16%,transparent)]`;
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [estado, setEstado] = useState<Estado>("idle");
  const [errorCampo, setErrorCampo] = useState<"name" | "email" | "phone" | "server" | "ya_inscrito" | null>(null);

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    setEstado("enviando");
    setErrorCampo(null);
    try {
      const res = await fetch("/api/evento-inscripcion", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim(), email: email.trim(), phone: phone.trim(), sesion: sabado ? "sabado" : undefined }),
      });
      const data = (await res.json().catch(() => null)) as { ok?: boolean; error?: string } | null;
      if (!res.ok || !data?.ok) {
        setErrorCampo((data?.error as "name" | "email" | "phone" | "ya_inscrito") || "server");
        setEstado("error");
        return;
      }
      enviarEvento(sabado ? "/clase-sabado" : "/clase-gratis", "lead");
      fbTrack("Lead", { content_name: sabado ? "Clase gratis presencial sábado 19/12" : "Clase gratis presencial 20/12" });
      setEstado("listo");
    } catch {
      setErrorCampo("server");
      setEstado("error");
    }
  }

  function clickWhatsapp() {
    fetch("/api/evento-inscripcion/click", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: email.trim() }),
      keepalive: true,
    }).catch(() => {});
  }

  if (estado === "listo") {
    return (
      <div className="rounded-2xl border border-accent/30 bg-accent/[0.06] p-6">
        <p className="text-lg font-semibold tracking-tight">¡Listo, {name.split(" ")[0]}! Tu lugar está reservado.</p>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          Último paso: entrá al grupo de WhatsApp de la clase. Ahí avisamos la dirección exacta y el horario. Acordate: el sorteo de las Viggo es solo para quienes estén presentes en la clase.
        </p>
        <a
          href={sabado ? WHATSAPP_EVENTO_SABADO_URL : WHATSAPP_EVENTO_URL}
          target="_blank"
          rel="noreferrer"
          onClick={clickWhatsapp}
          className="neon mt-5 flex w-full items-center justify-center rounded-full px-6 py-3.5 text-sm font-semibold transition"
        >
          Entrar al grupo de WhatsApp
        </a>
        <a
          href={EVENTO.mapsUrl}
          target="_blank"
          rel="noreferrer"
          className="mt-3 flex w-full items-center justify-center rounded-full border border-white/15 px-6 py-3.5 text-sm font-semibold text-ink transition hover:border-white/30"
        >
          Ver la ubicación en el mapa
        </a>
      </div>
    );
  }

  return (
    <form onSubmit={enviar} className={compacto ? "space-y-2.5" : "space-y-3"}>
      <div>
        <label htmlFor={`${id}-name`} className={etiqueta}>
          Tu nombre
        </label>
        <input
          id={`${id}-name`}
          type="text"
          required
          autoComplete="name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={compacto ? "Tu nombre y apellido" : "Nombre y apellido"}
          className={campo}
        />
        {errorCampo === "name" && <p className="mt-1.5 text-xs text-red-400">Escribí tu nombre.</p>}
      </div>
      <div>
        <label htmlFor={`${id}-email`} className={etiqueta}>
          Tu email
        </label>
        <input
          id={`${id}-email`}
          type="email"
          required
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder={compacto ? "Tu email" : "tu@email.com"}
          className={campo}
        />
        {errorCampo === "email" && <p className="mt-1.5 text-xs text-red-400">Ese email no parece válido.</p>}
      </div>
      <div>
        <label htmlFor={`${id}-phone`} className={etiqueta}>
          Tu WhatsApp (con código de país)
        </label>
        <input
          id={`${id}-phone`}
          type="tel"
          required
          autoComplete="tel"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          placeholder={compacto ? "Tu WhatsApp con código de país (+595…)" : "+595 981 234 567"}
          className={campo}
        />
        {errorCampo === "phone" && <p className="mt-1.5 text-xs text-red-400">Poné tu WhatsApp con código de país (ej. +595...).</p>}
      </div>

      <button
        disabled={estado === "enviando"}
        className="neon mt-2 flex w-full items-center justify-center rounded-full px-6 py-3.5 text-sm font-semibold transition disabled:opacity-50"
      >
        {estado === "enviando" ? "Reservando..." : "Reservar mi lugar gratis"}
      </button>
      {errorCampo === "ya_inscrito" && (
        <p className="mt-1 rounded-xl border border-accent/30 bg-accent/10 p-3 text-sm leading-snug text-ink">
          Ya estás inscrito en la clase del domingo {EVENTO.fechaTexto.split(" ").slice(1).join(" ")}. Es la misma clase, no hace falta anotarte de nuevo. Si no entraste al grupo de WhatsApp, escribinos y te lo pasamos.
        </p>
      )}
      {errorCampo === "server" && <p className="mt-1 text-sm text-red-400">No pudimos guardar tu inscripción. Probá de nuevo.</p>}
      {!compacto && (
      <p className="mt-3 text-xs leading-relaxed text-faint">
        Es gratis. El sorteo de máquinas es solo para quienes vengan a la clase. Usamos tu WhatsApp solo para avisarte de la clase y del sorteo.
      </p>
      )}
    </form>
  );
}
