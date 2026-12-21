"use client";

import { useEffect, useState } from "react";
import { ACADEMIA_INSCRIPCION_PAGO } from "@/lib/config";
import { ui } from "@/lib/ui";
import { fbTrack } from "@/lib/metaPixel";
import { DIAS, HORAS, MATRICULA_GS, NIVELES, TURMAS, fmtGs, matriculaDe, type Nivel, type Turma } from "@/lib/turmas";

const ORDEN: Nivel[] = ["iniciante", "avanzado", "educador"];

// Inscripción a la academia presencial: el alumno elige nivel y turma, ve el curso, paga por alias y adjunta el comprobante.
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

  function elegirNivel(x: Nivel) {
    setNivel(x);
    setTurma(null);
    setError("");
    setTimeout(() => document.getElementById("paso-2")?.scrollIntoView({ behavior: "smooth", block: "start" }), 60);
  }

  function elegirTurma(t: Turma) {
    setTurma(t);
    setError("");
    fbTrack("ViewContent", { content_name: t.label, value: t.mensualidad, currency: "PYG" });
    setTimeout(() => document.getElementById("paso-3")?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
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
      <div className="mx-auto max-w-xl rounded-3xl border border-accent/40 bg-accent/[0.07] p-6 text-center sm:p-8">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-accent text-2xl font-bold text-[#050B1F]">✓</div>
        <p className="mt-4 text-2xl font-bold tracking-tight">¡Listo! Ya estás inscripto</p>
        <p className="mt-3 text-base leading-relaxed text-white/75">
          Recibimos tu comprobante. Tu turma es <strong className="text-white">{turma.label}</strong>.
        </p>
        <p className="mt-3 text-base leading-relaxed text-white/75">Vamos a revisar tu pago y te escribimos por WhatsApp para confirmar tu lugar.</p>
        <p className="mt-5 text-sm text-white/50">Ya podés cerrar esta página.</p>
      </div>
    );
  }

  const total = turma ? turma.mensualidad + matricula : 0;

  return (
    <div className="mx-auto w-full max-w-2xl font-sans">
      {/* PASO 1: nivel */}
      <Paso n={1} titulo="Elegí tu nivel" ayuda="Tocá la opción que más se parece a vos." hecho={!!nivel}>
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
                <span className="flex items-start justify-between gap-3">
                  <span className="text-lg font-bold leading-tight">{NIVELES[x].nombre}</span>
                  <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 text-xs font-bold ${activo ? "border-accent bg-accent text-[#050B1F]" : "border-white/25 text-transparent"}`}>✓</span>
                </span>
                <span className="mt-1 block text-[15px] leading-snug text-white/70">{FRASE[x]}</span>
                <span className="mt-3 block text-base font-bold text-accent">
                  {fmtGs(NIVELES[x].mensualidad)} <span className="font-normal text-white/50">por mes</span>
                </span>
              </button>
            );
          })}
        </div>
      </Paso>

      {/* PASO 2: día y horario */}
      {nivel && (
        <Paso id="paso-2" n={2} titulo="Elegí tu día y horario" ayuda="Tocá el día y la hora que te queda mejor. Las clases duran lo mismo todos los días." hecho={!!turma}>
          <div className="grid gap-2.5">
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
                  className={`flex items-center justify-between gap-3 rounded-2xl border-2 px-4 py-4 text-left transition active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-40 ${activo ? "border-accent bg-accent/10" : "border-white/10 bg-white/[0.03] hover:border-white/25"}`}
                >
                  <span className="text-lg font-bold leading-tight">
                    {t.dia} <span className="font-normal text-white/60">· {t.hora} hs</span>
                  </span>
                  <span className={`shrink-0 rounded-full px-3 py-1 text-sm font-semibold ${lleno ? "bg-red-400/15 text-red-300" : activo ? "bg-accent text-[#050B1F]" : "bg-white/10 text-white/70"}`}>
                    {lleno ? "Completa" : activo ? "Elegida ✓" : "Elegir"}
                  </span>
                </button>
              );
            })}
          </div>
        </Paso>
      )}

      {turma && (
        <>
          {/* PASO 3: resumen y precio */}
          <Paso id="paso-3" n={3} titulo="Mirá qué incluye y cuánto pagás" ayuda="Revisá que tu turma sea la correcta." hecho>
            <div className="rounded-2xl border border-white/12 bg-white/[0.04] p-5">
              <p className="text-sm font-medium text-accent">Tu turma</p>
              <p className="mt-1 text-2xl font-bold leading-tight tracking-tight">{turma.label}</p>
              <p className="mt-5 text-sm font-medium text-white/60">Lo que vas a aprender</p>
              <ul className="mt-2 space-y-2.5">
                {NIVELES[turma.nivel].aprenderas.map((a) => (
                  <li key={a} className="flex gap-3 text-[15px] leading-snug text-white/85">
                    <span className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />
                    <span>{a}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-4 rounded-2xl border border-white/12 bg-black/25 p-5">
              <p className="text-sm font-medium text-white/60">Lo que pagás hoy</p>

              <div className="mt-3 flex items-start justify-between gap-4">
                <div>
                  <p className="text-base font-semibold">Matrícula</p>
                  <p className="mt-0.5 text-sm leading-snug text-white/55">Se paga una sola vez, al inscribirte</p>
                </div>
                <div className="shrink-0 text-right">
                  <p className={`text-base font-semibold ${matricula === 0 ? "text-white/40 line-through" : ""}`}>{fmtGs(MATRICULA_GS)}</p>
                  {matricula === 0 && <p className="mt-0.5 text-base font-bold text-accent">GRATIS · por tiempo limitado</p>}
                </div>
              </div>
              {matricula === 0 && (
                <p className="mt-3 rounded-xl bg-accent/10 px-3 py-2 text-sm leading-snug text-white/80">
                  Promo por tiempo limitado: si te inscribís ahora no pagás la matrícula, solo la primera mensualidad. Los lugares se están acabando.
                </p>
              )}

              <div className="mt-4 flex items-start justify-between gap-4 border-t border-white/10 pt-4">
                <div>
                  <p className="text-base font-semibold">Primera mensualidad</p>
                  <p className="mt-0.5 text-sm leading-snug text-white/55">Se paga ahora, al inscribirte</p>
                </div>
                <p className="shrink-0 text-base font-semibold">{fmtGs(turma.mensualidad)}</p>
              </div>

              <div className="mt-4 flex items-center justify-between gap-4 border-t border-white/10 pt-4">
                <p className="text-base font-bold">Total a transferir</p>
                <p className="text-3xl font-bold tracking-tight">{fmtGs(total)}</p>
              </div>
            </div>
          </Paso>

          {/* PASO 4: datos */}
          <Paso n={4} titulo="Escribí tus datos" ayuda="Los usamos para confirmar tu lugar por WhatsApp." hecho={datosOk}>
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
          </Paso>

          {/* PASO 5: pagar */}
          <Paso n={5} titulo="Hacé la transferencia" ayuda="Abrí la app de tu banco y transferí el monto exacto a este alias.">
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
            <p className="mt-3 text-sm leading-snug text-white/55">Cuando termines, sacá captura del comprobante que te da el banco. Lo vas a subir en el próximo paso.</p>
          </Paso>

          {/* PASO 6: comprobante */}
          <Paso n={6} titulo="Subí tu comprobante y listo" ayuda="Tocá el botón, elegí la captura del comprobante y después tocá “Inscribirme”.">
            <div className="rounded-2xl border border-amber-300/30 bg-amber-300/[0.07] p-4 text-sm leading-relaxed text-amber-100">
              <strong>Importante:</strong> subí solo el comprobante de pago de la primera mensualidad. Ninguna otra foto. Verificamos todos los pagos.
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
          </Paso>
        </>
      )}

      <p className="mt-10 text-center text-sm text-white/40">
        Clases de {DIAS[0].nombre.toLowerCase()} a {DIAS[6].nombre.toLowerCase()} · turnos {HORAS.join(", ")} hs
      </p>
    </div>
  );
}

const FRASE: Record<Nivel, string> = {
  iniciante: "Nunca cortaste o recién estás empezando.",
  avanzado: "Ya cortás y querés subir de nivel.",
  educador: "Sos barbero avanzado y querés enseñar. Solo 10 lugares.",
};

function Paso({ id, n, titulo, ayuda, hecho, children }: { id?: string; n: number; titulo: string; ayuda?: string; hecho?: boolean; children: React.ReactNode }) {
  return (
    <section id={id} className="mb-9 scroll-mt-5">
      <div className="mb-4 flex items-start gap-3">
        <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-base font-bold ${hecho ? "bg-accent text-[#050B1F]" : "border-2 border-accent text-accent"}`}>{hecho ? "✓" : n}</span>
        <div className="min-w-0 pt-0.5">
          <h2 className="text-xl font-bold leading-tight tracking-tight">
            <span className="text-white/45">Paso {n}. </span>
            {titulo}
          </h2>
          {ayuda && <p className="mt-1 text-[15px] leading-snug text-white/60">{ayuda}</p>}
        </div>
      </div>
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
