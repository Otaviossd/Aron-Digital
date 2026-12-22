"use client";

import { useEffect, useState } from "react";
import { ACADEMIA_INSCRIPCION_PAGO, ACADEMIA_WHATSAPP } from "@/lib/config";
import { ui } from "@/lib/ui";
import { fbTrack } from "@/lib/metaPixel";
import { DIAS, HORAS, MATRICULA_GS, NIVELES, TURMAS, fmtGs, matriculaDe, primeraClase, INICIO_CLASES, type Nivel, type Turma } from "@/lib/turmas";

const ORDEN: Nivel[] = ["iniciante", "avanzado", "educador"];

// Inscripción a la academia presencial: el alumno elige nivel y turma, ve el curso, paga por alias y adjunta el comprobante.
const wa = (texto: string) => `https://wa.me/${ACADEMIA_WHATSAPP}?text=${encodeURIComponent(texto)}`;

export default function InscripcionAcademia() {
  const [nivel, setNivel] = useState<Nivel | null>(null);
  const [turma, setTurma] = useState<Turma | null>(null);
  const [agotadas, setAgotadas] = useState<string[]>([]);
  const [nombre, setNombre] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [archivo, setArchivo] = useState<File | null>(null);
  const [copiado, setCopiado] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState("");
  const [hecho, setHecho] = useState(false);
  const [paso, setPaso] = useState(0);
  const [matriculaHoy, setMatriculaHoy] = useState<number | null>(null);

  useEffect(() => {
    // La fecha se lee en el navegador (no durante el prerender): la matrícula es gratis solo hasta el 11/01.
    setMatriculaHoy(matriculaDe());
    fetch("/api/academia-cupos", { cache: "no-store" })
      .then((r) => r.json())
      .then((j) => setAgotadas(Array.isArray(j.agotadas) ? j.agotadas : []))
      .catch(() => {});
  }, []);

  const matricula = matriculaHoy ?? MATRICULA_GS;
  const turmasNivel = nivel ? TURMAS.filter((t) => t.nivel === nivel) : [];
  const datosOk = nombre.trim().length >= 3 && /^\S+@\S+\.\S+$/.test(email.trim()) && phone.replace(/\D/g, "").length >= 8;

  function ir(n: number) {
    setError("");
    setPaso(n);
    window.scrollTo({ top: 0 });
  }

  function elegirNivel(x: Nivel) {
    setNivel(x);
    setTurma(null);
    setError("");
    setPaso(2);
  }

  function elegirTurma(t: Turma) {
    setTurma(t);
    setError("");
    fbTrack("ViewContent", { content_name: t.label, value: t.mensualidad, currency: "PYG" });
    setPaso(3);
  }

  async function copiar() {
    try {
      await navigator.clipboard.writeText(ACADEMIA_INSCRIPCION_PAGO.alias);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2000);
    } catch {
      /* ignorar */
    }
  }

  async function enviar() {
    if (!turma) return;
    setError("");
    if (nombre.trim().length < 3) return setError("Escribí tu nombre y apellido.");
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setError("Revisá tu email.");
    if (phone.replace(/\D/g, "").length < 8) return setError("Revisá tu WhatsApp (con código de país, ej. +595…).");
    if (!archivo) return setError("Adjuntá el comprobante de la transferencia.");
    setEnviando(true);
    try {
      const fd = new FormData();
      fd.set("nombre", nombre.trim());
      fd.set("email", email.trim());
      fd.set("phone", phone.trim());
      fd.set("turma", turma.key);
      fd.set("comprobante", archivo);
      const r = await fetch("/api/academia-inscripcion", { method: "POST", body: fd });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) {
        if (j.error === "agotado") {
          setAgotadas((a) => [...a, turma.key]);
          setTurma(null);
          throw new Error("Esa turma se completó. Elegí otra.");
        }
        throw new Error(j.error || "No pudimos enviar tu inscripción.");
      }
      fbTrack("Lead", { content_name: turma.label, value: turma.mensualidad + matricula, currency: "PYG" });
      setHecho(true);
      window.scrollTo({ top: 0 });
    } catch (e) {
      setError(e instanceof Error ? e.message : "No pudimos enviar tu inscripción.");
    }
    setEnviando(false);
  }

  if (hecho && turma) {
    return (
      <div className="mx-auto max-w-xl rounded-3xl border border-accent/40 bg-accent/[0.07] p-6 text-center sm:p-8">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-accent text-2xl font-bold text-[#050B1F]">✓</div>
        <p className="mt-4 text-2xl font-bold tracking-tight">¡Listo! Ya estás inscripto</p>
        <p className="mt-3 text-base leading-relaxed text-white/75">
          Recibimos tu comprobante. Tu turma es <strong className="text-white">{turma.label}</strong>.
        </p>
        <p className="mt-3 text-base leading-relaxed text-white/75">Vamos a revisar tu pago y te escribimos por WhatsApp para confirmar tu lugar.</p>
        <p className="mt-3 text-base leading-relaxed text-white/75">Tu primera clase: <strong className="text-white">{primeraClase(turma).texto}, {turma.hora} hs</strong>.</p>
        <p className="mt-5 text-sm text-white/50">Ya podés cerrar esta página.</p>
      </div>
    );
  }

  const total = turma ? turma.mensualidad + matricula : 0;
  const clase = turma ? primeraClase(turma) : null;
  const msgDudas = wa("Hola! Tengo una duda sobre la inscripción a la academia presencial de La Nueva Ola.");

  const puedeSeguir = paso === 1 ? !!nivel : paso === 2 ? !!turma : paso === 4 ? datosOk : true;

  return (
    <div className="mx-auto flex min-h-[calc(100svh-5rem)] w-full max-w-md flex-col font-sans">
      {/* Barra superior: progreso y ayuda por WhatsApp */}
      <div className="mb-5">
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm font-semibold text-white/80">La Nueva Ola Academy</p>
          <a href={msgDudas} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 rounded-full border border-accent/40 bg-accent/10 px-3 py-1.5 text-sm font-semibold text-accent">
            <span aria-hidden>💬</span> ¿Dudas? WhatsApp
          </a>
        </div>
        {paso > 0 && (
          <div className="mt-4">
            <p className="text-sm font-medium text-white/60">Paso {paso} de 6</p>
            <div className="mt-2 flex gap-1.5" aria-hidden>
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <span key={i} className={`h-1.5 flex-1 rounded-full ${i <= paso ? "bg-accent" : "bg-white/15"}`} />
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="flex-1">
        {/* INICIO: video y confianza */}
        {paso === 0 && (
          <div>
            <h1 className="text-[clamp(1.75rem,7vw,2.25rem)] font-bold leading-[1.08] tracking-tight">Academia de barbería presencial en Ciudad del Este</h1>
            <p className="mt-3 text-base leading-relaxed text-white/70">
              Mirá lo que dicen alumnos de Aaron Dalla Rosa. Las clases empiezan la semana del <strong className="text-white">{INICIO_CLASES.dia} de {INICIO_CLASES.mes}</strong>.
            </p>

            <video
              className="mx-auto mt-5 aspect-[9/16] max-h-[56svh] w-auto rounded-2xl border border-white/10 bg-black object-cover"
              controls
              playsInline
              preload="metadata"
              poster="/academia/testimonios.jpg"
              src="/academia/testimonios.mp4"
            />

            <ul className="mt-5 grid gap-2.5">
              {CONFIANZA.map((c) => (
                <li key={c.t} className="flex gap-3 rounded-2xl border border-white/10 bg-white/[0.04] p-3.5">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-accent text-sm font-bold text-[#050B1F]">✓</span>
                  <span className="text-[15px] leading-snug">
                    <strong className="block">{c.t}</strong>
                    <span className="text-white/65">{c.d}</span>
                  </span>
                </li>
              ))}
            </ul>

            <button type="button" onClick={() => ir(1)} className={`${ui.boton} mt-6 w-full py-4 text-lg font-bold`}>
              Quiero inscribirme
            </button>
            <p className="mt-3 text-center text-sm text-white/50">Son 6 pasos y te lleva 3 minutos.</p>
          </div>
        )}

        {paso === 1 && (
          <Titulo t="¿Cuál es tu nivel?" a="Tocá la opción que más se parece a vos.">
            <div className="grid gap-3">
              {ORDEN.map((x) => {
                const activo = nivel === x;
                return (
                  <button
                    key={x}
                    type="button"
                    onClick={() => elegirNivel(x)}
                    aria-pressed={activo}
                    className={`rounded-2xl border-2 p-4 text-left transition active:scale-[0.99] ${activo ? "border-accent bg-accent/10" : "border-white/10 bg-white/[0.03] hover:border-white/25"}`}
                  >
                    <span className="text-lg font-bold leading-tight">{NIVELES[x].nombre}</span>
                    <span className="mt-1 block text-[15px] leading-snug text-white/70">{FRASE[x]}</span>
                    <span className="mt-3 block text-base font-bold text-accent">
                      {fmtGs(NIVELES[x].mensualidad)} <span className="font-normal text-white/50">por mes</span>
                    </span>
                  </button>
                );
              })}
            </div>
          </Titulo>
        )}

        {paso === 2 && (
          <Titulo t="Elegí tu día y horario" a={`Las clases empiezan la semana del ${INICIO_CLASES.dia} de ${INICIO_CLASES.mes}. Abajo ves qué día arranca cada turno.`}>
            <div className="grid gap-2.5">
              {turmasNivel.map((t) => {
                const lleno = agotadas.includes(t.key);
                const activo = turma?.key === t.key;
                const pc = primeraClase(t);
                return (
                  <button
                    key={t.key}
                    type="button"
                    disabled={lleno}
                    onClick={() => elegirTurma(t)}
                    aria-pressed={activo}
                    className={`flex items-center justify-between gap-3 rounded-2xl border-2 px-4 py-3.5 text-left transition active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-40 ${activo ? "border-accent bg-accent/10" : "border-white/10 bg-white/[0.03] hover:border-white/25"}`}
                  >
                    <span>
                      <span className="block text-lg font-bold leading-tight">
                        {t.dia} <span className="font-normal text-white/60">· {t.hora} hs</span>
                      </span>
                      <span className="mt-0.5 block text-sm text-white/55">Empieza el {pc.dia.toLowerCase()} {pc.n} de {INICIO_CLASES.mes}</span>
                    </span>
                    {lleno && <span className="shrink-0 rounded-full bg-red-400/15 px-3 py-1 text-sm font-semibold text-red-300">Completa</span>}
                  </button>
                );
              })}
            </div>
          </Titulo>
        )}

        {paso === 3 && turma && clase && (
          <Titulo t="Revisá tu inscripción" a="Mirá que todo esté bien antes de seguir.">
            <div className="rounded-2xl border border-white/12 bg-white/[0.04] p-5">
              <p className="text-sm font-medium text-accent">Tu turma</p>
              <p className="mt-1 text-xl font-bold leading-tight tracking-tight">{turma.label}</p>
              <p className="mt-3 rounded-xl bg-accent/10 px-3 py-2.5 text-[15px] leading-snug text-white/85">
                📅 Tu primera clase: <strong>{clase.texto}, {turma.hora} hs</strong>
              </p>
              <p className="mt-3 text-sm text-white/60">📍 LNO Academy, Ciudad del Este (clases presenciales)</p>
            </div>

            <div className="mt-4 rounded-2xl border border-white/12 bg-black/25 p-5">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-base font-semibold">Matrícula</p>
                  <p className="mt-0.5 text-sm leading-snug text-white/55">Se paga una sola vez</p>
                </div>
                <div className="shrink-0 text-right">
                  <p className={`text-base font-semibold ${matricula === 0 ? "text-white/40 line-through" : ""}`}>{fmtGs(MATRICULA_GS)}</p>
                  {matricula === 0 && <p className="mt-0.5 text-sm font-bold text-accent">GRATIS por tiempo limitado</p>}
                </div>
              </div>
              <div className="mt-3 flex items-start justify-between gap-4 border-t border-white/10 pt-3">
                <div>
                  <p className="text-base font-semibold">Primera mensualidad</p>
                  <p className="mt-0.5 text-sm leading-snug text-white/55">Se paga ahora</p>
                </div>
                <p className="shrink-0 text-base font-semibold">{fmtGs(turma.mensualidad)}</p>
              </div>
              <div className="mt-3 flex items-center justify-between gap-4 border-t border-white/10 pt-3">
                <p className="text-base font-bold">Total a transferir</p>
                <p className="text-2xl font-bold tracking-tight">{fmtGs(total)}</p>
              </div>
            </div>
            <p className="mt-3 text-sm leading-snug text-white/55">Podés cancelar cuando quieras: si no querés seguir, avisanos por WhatsApp y no pagás el mes siguiente.</p>
          </Titulo>
        )}

        {paso === 4 && (
          <Titulo t="Escribí tus datos" a="Los usamos solo para confirmar tu lugar por WhatsApp.">
            <div className="grid gap-3">
              <Campo etiqueta="Tu nombre y apellido">
                <input className={ui.campo} placeholder="Ej: Juan Pérez" value={nombre} onChange={(e) => setNombre(e.target.value)} autoComplete="name" />
              </Campo>
              <Campo etiqueta="Tu email">
                <input className={ui.campo} placeholder="Ej: juan@gmail.com" type="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
              </Campo>
              <Campo etiqueta="Tu WhatsApp, con código de país">
                <input className={ui.campo} placeholder="Ej: +595 981 123 456" type="tel" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} autoComplete="tel" />
              </Campo>
            </div>
          </Titulo>
        )}

        {paso === 5 && (
          <Titulo t="Hacé la transferencia" a="Abrí la app de tu banco y transferí el monto exacto a este alias.">
            <div className="rounded-2xl border border-white/12 bg-black/25 p-5">
              <p className="text-sm text-white/60">Monto a transferir</p>
              <p className="text-3xl font-bold tracking-tight">{fmtGs(total)}</p>
              <p className="mt-5 text-sm text-white/60">Alias</p>
              <p className="break-all text-2xl font-bold tracking-tight">{ACADEMIA_INSCRIPCION_PAGO.alias}</p>
              {ACADEMIA_INSCRIPCION_PAGO.titular && <p className="mt-1 text-sm text-white/55">A nombre de {ACADEMIA_INSCRIPCION_PAGO.titular}</p>}
              <button
                type="button"
                onClick={copiar}
                className={`mt-4 w-full rounded-xl py-3.5 text-base font-bold transition active:scale-[0.99] ${copiado ? "bg-accent text-[#050B1F]" : "border-2 border-white/25 hover:bg-white/5"}`}
              >
                {copiado ? "✓ Alias copiado" : "Copiar alias"}
              </button>
            </div>
            <p className="mt-3 rounded-xl bg-white/[0.05] px-3 py-2.5 text-sm leading-snug text-white/70">
              🔒 Pago seguro: transferís directo a la cuenta de {ACADEMIA_INSCRIPCION_PAGO.titular || "Aaron Dalla Rosa"}. No pedimos datos de tarjeta ni claves.
            </p>
            <p className="mt-3 text-sm leading-snug text-white/55">Cuando termines, sacá captura del comprobante que te da el banco. La vas a subir en el próximo paso.</p>
          </Titulo>
        )}

        {paso === 6 && (
          <Titulo t="Subí tu comprobante" a="Tocá el botón, elegí la captura y después tocá “Inscribirme”.">
            <div className="rounded-2xl border border-amber-300/30 bg-amber-300/[0.07] p-4 text-sm leading-relaxed text-amber-100">
              <strong>Importante:</strong> subí solo el comprobante de pago de la primera mensualidad. Ninguna otra foto.
            </div>
            <input id="ia-archivo" type="file" accept="image/*,application/pdf" onChange={(e) => setArchivo(e.target.files?.[0] ?? null)} className="sr-only" />
            <label
              htmlFor="ia-archivo"
              className={`mt-3 flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-4 py-6 text-center transition ${archivo ? "border-accent bg-accent/10" : "border-white/25 hover:border-white/40"}`}
            >
              <span className="text-base font-bold">{archivo ? "✓ Comprobante cargado" : "Tocá acá para subir el comprobante"}</span>
              <span className="mt-1 max-w-full break-all text-sm text-white/60">{archivo ? archivo.name : "Foto o captura de pantalla"}</span>
              {archivo && <span className="mt-2 text-sm font-medium text-accent">Tocá de nuevo para cambiarlo</span>}
            </label>
            {error && <p className="mt-4 rounded-xl bg-red-400/10 px-4 py-3 text-[15px] leading-snug text-red-200">{error}</p>}
            <button type="button" onClick={enviar} disabled={enviando} className={`${ui.boton} mt-5 w-full py-4 text-lg font-bold disabled:opacity-60`}>
              {enviando ? "Enviando…" : "Inscribirme"}
            </button>
            <p className="mt-3 text-center text-sm text-white/45">Después de enviar, te escribimos por WhatsApp para confirmar.</p>
          </Titulo>
        )}
      </div>

      {/* Navegación */}
      {paso > 0 && (
        <div className="mt-6 flex gap-3">
          <button type="button" onClick={() => ir(paso - 1)} className="rounded-2xl border-2 border-white/20 px-5 py-3.5 text-base font-bold active:scale-[0.99]">
            ← Atrás
          </button>
          {paso < 6 && (
            <button
              type="button"
              disabled={!puedeSeguir}
              onClick={() => ir(paso + 1)}
              className={`${ui.boton} flex-1 py-3.5 text-base font-bold disabled:opacity-35`}
            >
              {paso === 1 ? "Elegí un nivel arriba" : paso === 2 ? "Elegí un horario arriba" : paso === 4 ? "Continuar" : "Siguiente"}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

const CONFIANZA = [
  { t: "Pago seguro", d: "Transferís directo a la cuenta de Aaron Dalla Rosa. Nada de tarjetas ni claves." },
  { t: "Cancelás cuando quieras", d: "Si no querés seguir, avisás por WhatsApp y listo." },
  { t: "Te confirmamos por WhatsApp", d: "Revisamos tu pago y te escribimos para confirmar tu lugar." },
];

const FRASE: Record<Nivel, string> = {
  iniciante: "Nunca cortaste o recién estás empezando.",
  avanzado: "Ya cortás y querés subir de nivel.",
  educador: "Sos barbero avanzado y querés enseñar. Solo 10 lugares.",
};

function Titulo({ t, a, children }: { t: string; a?: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="text-2xl font-bold leading-tight tracking-tight">{t}</h2>
      {a && <p className="mb-4 mt-1.5 text-[15px] leading-snug text-white/60">{a}</p>}
      {children}
    </section>
  );
}

function Campo({ etiqueta, children }: { etiqueta: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-medium text-white/75">{etiqueta}</span>
      {children}
    </label>
  );
}
