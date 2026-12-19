"use client";

import { useEffect, useState } from "react";
import { ACADEMIA_INSCRIPCION_PAGO } from "@/lib/config";
import { ui } from "@/lib/ui";
import { fbTrack } from "@/lib/metaPixel";
import { DIAS, HORAS, MATRICULA_GS, NIVELES, TURMAS, fmtGs, matriculaDe, type Nivel, type Turma } from "@/lib/turmas";

const ORDEN: Nivel[] = ["iniciante", "avanzado", "educador"];

// Inscripción a la academia presencial: el alumno elige nivel y turma, ve el curso, paga por alias y adjunta el comprobante.
export default function InscripcionAcademia() {
  const [nivel, setNivel] = useState<Nivel>("iniciante");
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
  const [matriculaHoy, setMatriculaHoy] = useState<number | null>(null);

  useEffect(() => {
    // La fecha se lee en el navegador (no durante el prerender): la matrícula es gratis solo hasta el 20/12.
    setMatriculaHoy(matriculaDe());
    fetch("/api/academia-cupos", { cache: "no-store" })
      .then((r) => r.json())
      .then((j) => setAgotadas(Array.isArray(j.agotadas) ? j.agotadas : []))
      .catch(() => {});
  }, []);

  const matricula = matriculaHoy ?? MATRICULA_GS;
  const n = NIVELES[nivel];
  const turmasNivel = TURMAS.filter((t) => t.nivel === nivel);

  function elegirNivel(x: Nivel) {
    setNivel(x);
    setTurma(null);
    setError("");
  }

  function elegirTurma(t: Turma) {
    setTurma(t);
    setError("");
    fbTrack("ViewContent", { content_name: t.label, value: t.mensualidad, currency: "PYG" });
    setTimeout(() => document.getElementById("detalle")?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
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
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (e) {
      setError(e instanceof Error ? e.message : "No pudimos enviar tu inscripción.");
    }
    setEnviando(false);
  }

  if (hecho && turma) {
    return (
      <div className="mx-auto max-w-xl rounded-3xl border border-accent/40 bg-accent/[0.07] p-7 text-center">
        <p className="fuente-display text-3xl">¡Listo, ya estás inscripto!</p>
        <p className="mt-3 text-[15px] leading-relaxed text-white/75">
          Recibimos tu comprobante. Tu turma: <strong className="text-white">{turma.label}</strong>. Vamos a revisar el pago y te escribimos por WhatsApp
          para confirmar tu lugar.
        </p>
        <p className="mt-4 text-sm text-white/55">Podés cerrar esta página.</p>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-3xl">
      {/* 1. Nivel */}
      <p className="mb-3 text-sm font-medium text-white/60">1. ¿Cuál es tu nivel?</p>
      <div className="grid gap-3 sm:grid-cols-3">
        {ORDEN.map((x) => {
          const activo = nivel === x;
          return (
            <button
              key={x}
              type="button"
              onClick={() => elegirNivel(x)}
              aria-pressed={activo}
              className={`rounded-2xl border p-4 text-left transition ${activo ? "border-accent bg-accent/10" : "border-white/10 bg-white/[0.03] hover:border-white/25"}`}
            >
              <p className="text-base font-semibold">{NIVELES[x].nombre}</p>
              <p className="mt-1 text-xs leading-relaxed text-white/60">{x === "iniciante" ? "Recién empezás" : x === "avanzado" ? "Ya cortás" : "Querés enseñar"}</p>
              <p className="mt-3 text-sm font-semibold text-accent">{fmtGs(NIVELES[x].mensualidad)}<span className="font-normal text-white/50"> / mes</span></p>
            </button>
          );
        })}
      </div>

      <div className="mt-5 rounded-2xl border border-white/10 bg-white/[0.03] p-5">
        <p className="fuente-display text-2xl">{n.titulo}</p>
        <p className="mt-1 text-sm text-white/65">{n.para}</p>
      </div>

      {/* 2. Turma */}
      <p className="mb-3 mt-8 text-sm font-medium text-white/60">2. Elegí tu día y horario</p>
      <div className="grid gap-2 sm:grid-cols-2">
        {turmasNivel.map((t) => {
          const lleno = agotadas.includes(t.key);
          const activo = turma?.key === t.key;
          return (
            <button
              key={t.key}
              type="button"
              disabled={lleno}
              onClick={() => elegirTurma(t)}
              aria-pressed={activo}
              className={`flex items-center justify-between rounded-xl border px-4 py-3.5 text-left transition disabled:cursor-not-allowed disabled:opacity-45 ${activo ? "border-accent bg-accent/10" : "border-white/10 bg-white/[0.03] hover:border-white/25"}`}
            >
              <span>
                <span className="block text-[15px] font-semibold">{t.dia}</span>
                <span className="block text-xs text-white/60">{t.hora} hs</span>
              </span>
              <span className={`text-xs font-medium ${lleno ? "text-red-300" : activo ? "text-accent" : "text-white/45"}`}>{lleno ? "Completa" : activo ? "Elegida ✓" : "Elegir"}</span>
            </button>
          );
        })}
      </div>
      {turmasNivel.length === 0 && <p className="text-sm text-white/55">Sin turmas disponibles.</p>}

      {/* 3. Detalle y pago */}
      {turma && (
        <section id="detalle" className="mt-8 scroll-mt-6 rounded-3xl border border-white/12 bg-white/[0.04] p-5 sm:p-7">
          <p className="text-sm font-medium text-accent">Tu turma</p>
          <p className="fuente-display mt-1 text-3xl">{turma.label}</p>

          <p className="mt-5 text-sm font-medium text-white/60">Lo que vas a aprender</p>
          <ul className="mt-2 space-y-2">
            {NIVELES[turma.nivel].aprenderas.map((a) => (
              <li key={a} className="flex gap-2 text-[15px] leading-snug text-white/80">
                <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />
                {a}
              </li>
            ))}
          </ul>

          <div className="mt-6 rounded-2xl border border-white/10 bg-black/20 p-4">
            <div className="flex items-baseline justify-between text-[15px]">
              <span className="text-white/70">Matrícula (se paga una sola vez)</span>
              <span className="flex items-baseline gap-2">
                <span className="text-white/45 line-through">{fmtGs(MATRICULA_GS)}</span>
                {matricula === 0 && <span className="font-semibold text-accent">Gratis hoy</span>}
              </span>
            </div>
            {matricula === 0 && <p className="mt-1 text-xs text-white/50">Válido solo para quienes están presentes hoy en la clase.</p>}
            <div className="mt-3 flex items-baseline justify-between text-[15px]">
              <span className="text-white/70">Primera mensualidad (se paga al inscribirte)</span>
              <span className="font-semibold">{fmtGs(turma.mensualidad)}</span>
            </div>
            <div className="mt-3 flex items-baseline justify-between border-t border-white/10 pt-3">
              <span className="font-semibold">Total a transferir</span>
              <span className="text-2xl font-semibold tracking-tight">{fmtGs(turma.mensualidad + matricula)}</span>
            </div>
          </div>

          <p className="mt-6 text-sm font-medium text-white/60">Tus datos</p>
          <div className="mt-2 grid gap-3">
            <input className={ui.campo} placeholder="Nombre y apellido" value={nombre} onChange={(e) => setNombre(e.target.value)} autoComplete="name" />
            <input className={ui.campo} placeholder="Email" type="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
            <input className={ui.campo} placeholder="WhatsApp con código de país (+595…)" type="tel" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} autoComplete="tel" />
          </div>

          <p className="mt-6 text-sm font-medium text-white/60">Pagá por transferencia al alias</p>
          <div className="mt-2 rounded-2xl border border-white/10 bg-black/20 p-4">
            <p className="break-all text-xl font-semibold">{ACADEMIA_INSCRIPCION_PAGO.alias}</p>
            {ACADEMIA_INSCRIPCION_PAGO.titular && <p className="mt-1 text-xs text-white/55">A nombre de {ACADEMIA_INSCRIPCION_PAGO.titular}</p>}
            <button type="button" onClick={copiar} className="mt-3 rounded-lg border border-white/20 px-3 py-1.5 text-xs font-medium hover:bg-white/5">
              {copiado ? "¡Copiado!" : "Copiar alias"}
            </button>
          </div>

          <label htmlFor="ia-archivo" className="mb-1.5 mt-5 block text-xs font-medium text-white/60">
            Adjuntá el comprobante de la primera mensualidad
          </label>
          <input
            id="ia-archivo"
            type="file"
            accept="image/*,application/pdf"
            onChange={(e) => setArchivo(e.target.files?.[0] ?? null)}
            className={`${ui.campo} file:mr-3 file:rounded-md file:border-0 file:bg-white/10 file:px-3 file:py-1 file:text-xs file:text-white`}
          />
          <p className="mt-2 text-[11px] leading-relaxed text-white/45">
            Adjuntá solo el comprobante de pago y ninguna otra foto. Verificamos todos los pagos: subí únicamente el comprobante real.
          </p>

          {error && <p className="mt-4 text-sm text-red-300">{error}</p>}
          <button type="button" onClick={enviar} disabled={enviando} className={`${ui.boton} mt-5 w-full py-3.5 disabled:opacity-60`}>
            {enviando ? "Enviando…" : "Ya pagué, inscribirme"}
          </button>
        </section>
      )}

      <p className="mt-8 text-center text-xs text-white/40">
        Clases de {DIAS[0].nombre.toLowerCase()} a {DIAS[6].nombre.toLowerCase()} · turnos {HORAS.join(", ")} hs
      </p>
    </div>
  );
}
