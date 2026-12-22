"use client";

import { useEffect, useState } from "react";
import { ACADEMIA_INSCRIPCION_PAGO, ACADEMIA_WHATSAPP, EVENTO } from "@/lib/config";
import { fbTrack } from "@/lib/metaPixel";
import { MATRICULA_GS, NIVELES, TURMAS, fmtGs, matriculaDe, primeraClase, INICIO_CLASES, type Nivel, type Turma } from "@/lib/turmas";

// Página de venta + inscripción de la academia presencial (fondo claro).
// Arriba: una página de venta corta. Al tocar "Inscribirme", se abre la inscripción guiada: una pantalla por paso.

const ORDEN: Nivel[] = ["iniciante", "avanzado", "educador"];
const PASOS = ["Nivel", "Horario", "Resumen", "Datos", "Pago", "Comprobante"];
const TITULAR = ACADEMIA_INSCRIPCION_PAGO.titular || "Aaron Dalla Rosa";
const wa = (texto: string) => `https://wa.me/${ACADEMIA_WHATSAPP}?text=${encodeURIComponent(texto)}`;
const MSG_DUDA = "Hola! Tengo una duda sobre la inscripción a la academia presencial de La Nueva Ola.";

const btnPrimario =
  "inline-flex items-center justify-center rounded-xl bg-gradient-to-r from-[#3D7BF0] to-[#1A45B5] px-6 py-4 text-base font-medium text-white shadow-[0_10px_24px_-10px_rgba(26,75,184,0.8)] transition hover:brightness-110 active:scale-[0.99] disabled:cursor-not-allowed disabled:from-[#C9D3E3] disabled:to-[#C9D3E3] disabled:shadow-none";
const btnSecundario =
  "inline-flex items-center justify-center rounded-xl border border-[#D6E0F0] bg-white px-5 py-4 text-base font-medium text-[#0D2B6B] transition hover:border-[#2F6BFF] active:scale-[0.99]";
const campo =
  "w-full rounded-xl border border-[#D9DDE2] bg-white px-4 py-3.5 text-base text-[#0D2B6B] outline-none transition placeholder:text-[#9AA1AB] focus:border-[#2F6BFF] focus:ring-4 focus:ring-[#2F6BFF]/15";

export default function InscripcionAcademia() {
  const [abierto, setAbierto] = useState(false);
  const [paso, setPaso] = useState(1);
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
    // La fecha se lee en el navegador (no durante el prerender).
    setMatriculaHoy(matriculaDe());
    fetch("/api/academia-cupos", { cache: "no-store" })
      .then((r) => r.json())
      .then((j) => setAgotadas(Array.isArray(j.agotadas) ? j.agotadas : []))
      .catch(() => {});
  }, []);

  const matricula = matriculaHoy ?? MATRICULA_GS;
  const turmasNivel = nivel ? TURMAS.filter((t) => t.nivel === nivel) : [];
  const datosOk = nombre.trim().length >= 3 && /^\S+@\S+\.\S+$/.test(email.trim()) && phone.replace(/\D/g, "").length >= 8;
  const total = turma ? turma.mensualidad + matricula : 0;
  const clase = turma ? primeraClase(turma) : null;

  function abrir(n?: Nivel) {
    if (n) {
      setNivel(n);
      setTurma(null);
    }
    setPaso(n ? 2 : 1);
    setAbierto(true);
    setError("");
    window.scrollTo({ top: 0 });
    fbTrack("InitiateCheckout", { content_name: "Academia presencial" });
  }

  function ir(n: number) {
    setError("");
    if (n < 1) {
      setAbierto(false);
      window.scrollTo({ top: 0 });
      return;
    }
    setPaso(n);
    window.scrollTo({ top: 0 });
    if (n === 5 && turma) fbTrack("AddPaymentInfo", { content_name: turma.label, value: total, currency: "PYG" });
  }

  function elegirNivel(x: Nivel) {
    if (nivel !== x) setTurma(null);
    setNivel(x);
    ir(2);
  }

  function elegirTurma(t: Turma) {
    setTurma(t);
    fbTrack("ViewContent", { content_name: t.label, value: t.mensualidad, currency: "PYG" });
    ir(3);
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
    if (nombre.trim().length < 3) return setError("Escribí tu nombre y apellido (paso 4).");
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setError("Revisá tu email (paso 4).");
    if (phone.replace(/\D/g, "").length < 8) return setError("Revisá tu WhatsApp (paso 4).");
    if (!archivo) return setError("Subí la captura del comprobante.");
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
          setPaso(2);
          throw new Error("Ese horario se completó recién. Elegí otro, por favor.");
        }
        throw new Error(j.error || "No pudimos enviar tu inscripción. Probá de nuevo o escribinos por WhatsApp.");
      }
      // Compra: la persona envió el comprobante. Mismo eventID que manda el servidor (Meta no la cuenta dos veces).
      fbTrack("Purchase", { content_name: turma.label, content_category: "Academia presencial", value: j.total ?? total, currency: "PYG" }, { eventID: j.eventId });
      setHecho(true);
      window.scrollTo({ top: 0 });
    } catch (e) {
      setError(e instanceof Error ? e.message : "No pudimos enviar tu inscripción.");
    }
    setEnviando(false);
  }

  // ---------- Listo ----------
  if (hecho && turma && clase) {
    return (
      <Marco>
        <div className="mx-auto max-w-md px-5 pb-16 pt-14 text-center">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#EAF0FF]">
            <Check className="h-8 w-8 text-[#1D4ED8]" />
          </div>
          <h1 className="mt-6 text-3xl font-bold tracking-tight">Recibimos tu inscripción</h1>
          <p className="mt-3 text-base leading-relaxed text-[#5B636E]">
            Gracias, {nombre.trim().split(/\s+/)[0]}. Vamos a revisar tu comprobante y te enviamos por WhatsApp la confirmación de tu lugar y tu recibo de pago.
          </p>
          <div className="mt-8 rounded-2xl border border-[#E3E8F2] bg-[#F3F6FC] p-5 text-left">
            <Fila k="Turma" v={turma.label} />
            <Fila k="Primera clase" v={`${clase.texto}, ${turma.hora} hs`} />
            <Fila k="Lugar" v="LNO Academy, Ciudad del Este" ultimo />
          </div>
          <a href={wa(`Hola! Acabo de inscribirme en ${turma.label}. Mi nombre es ${nombre.trim()}.`)} target="_blank" rel="noreferrer" className={`${btnSecundario} mt-6 w-full`}>
            Escribir por WhatsApp
          </a>
          <p className="mt-4 text-sm text-[#8A929C]">Ya podés cerrar esta página.</p>
        </div>
      </Marco>
    );
  }

  // ---------- Inscripción guiada ----------
  if (abierto) {
    const puedeSeguir = paso === 1 ? !!nivel : paso === 2 ? !!turma : paso === 4 ? datosOk : true;
    return (
      <Marco>
        <header className="sticky top-0 z-20 border-b border-[#EBEFF6] bg-white/95 backdrop-blur">
          <div className="mx-auto flex max-w-md items-center justify-between gap-3 px-5 py-3.5">
            <button type="button" onClick={() => ir(paso - 1)} className="-ml-2 inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-[15px] font-medium text-[#5B636E] hover:text-[#0D2B6B]">
              <Flecha /> Atrás
            </button>
            <p className="text-[15px] font-semibold">Inscripción</p>
            <a href={wa(MSG_DUDA)} target="_blank" rel="noreferrer" className="rounded-lg px-2 py-1.5 text-[15px] font-medium text-[#1D4ED8]">
              Ayuda
            </a>
          </div>
          <div className="mx-auto max-w-md px-5 pb-3.5">
            <div className="flex gap-1" aria-hidden>
              {PASOS.map((_, i) => (
                <span key={i} className={`h-1 flex-1 rounded-full transition-colors ${i < paso ? "bg-[#2F6BFF]" : "bg-[#E3E8F2]"}`} />
              ))}
            </div>
            <p className="mt-2 text-[13px] text-[#8A929C]">
              Paso {paso} de {PASOS.length} · {PASOS[paso - 1]}
            </p>
          </div>
        </header>

        <div className="mx-auto max-w-md px-5 pb-36 pt-7">
          {paso === 1 && (
            <Paso t="¿Cuál es tu nivel?" a="Elegí la opción que más se parece a vos. Si dudás, escribinos y te ayudamos a elegir.">
              <div className="grid gap-3">
                {ORDEN.map((x) => (
                  <Opcion key={x} activo={nivel === x} onClick={() => elegirNivel(x)}>
                    <span className="flex items-baseline justify-between gap-3">
                      <span className="text-[17px] font-semibold">{NIVELES[x].nombre}</span>
                      <span className="shrink-0 text-[15px] font-semibold">{fmtGs(NIVELES[x].mensualidad)}<span className="font-normal text-[#8A929C]">/mes</span></span>
                    </span>
                    <span className="mt-1 block text-[15px] leading-snug text-[#5B636E]">{FRASE[x]}</span>
                  </Opcion>
                ))}
              </div>
            </Paso>
          )}

          {paso === 2 && nivel && (
            <Paso t="Elegí tu día y horario" a={`Las clases empiezan la semana del ${INICIO_CLASES.dia} de ${INICIO_CLASES.mes}. Vas una vez por semana, siempre el mismo día y hora.`}>
              <p className="mb-3 text-sm font-medium text-[#5B636E]">{NIVELES[nivel].nombre}</p>
              <div className="grid gap-2.5">
                {turmasNivel.map((t) => {
                  const lleno = agotadas.includes(t.key);
                  const pc = primeraClase(t);
                  return (
                    <Opcion key={t.key} activo={turma?.key === t.key} disabled={lleno} onClick={() => elegirTurma(t)}>
                      <span className="flex items-center justify-between gap-3">
                        <span>
                          <span className="block text-[17px] font-semibold">
                            {t.dia}, {t.hora} hs
                          </span>
                          <span className="mt-0.5 block text-sm text-[#5B636E]">{lleno ? "Este horario está completo" : `Primera clase: ${pc.dia.toLowerCase()} ${pc.n} de ${INICIO_CLASES.mes}`}</span>
                        </span>
                        {lleno && <span className="shrink-0 rounded-full bg-[#F1F2F4] px-2.5 py-1 text-xs font-semibold text-[#8A929C]">Completo</span>}
                      </span>
                    </Opcion>
                  );
                })}
              </div>
            </Paso>
          )}

          {paso === 3 && turma && clase && (
            <Paso t="Revisá tu inscripción" a="Fijate que esté todo bien. En el próximo paso completás tus datos.">
              <div className="rounded-2xl border border-[#E3E8F2] p-5">
                <Fila k="Nivel" v={NIVELES[turma.nivel].nombre} />
                <Fila k="Horario" v={`${turma.dia}, ${turma.hora} hs`} />
                <Fila k="Primera clase" v={clase.texto} />
                <Fila k="Lugar" v="LNO Academy, Ciudad del Este" ultimo />
              </div>

              <div className="mt-3 rounded-2xl bg-[#F3F6FC] p-5">
                <div className="flex items-baseline justify-between gap-4 py-1.5">
                  <span className="text-[15px] text-[#5B636E]">Matrícula</span>
                  <span className="text-[15px]">
                    {matricula === 0 ? (
                      <>
                        <span className="mr-2 text-[#9AA1AB] line-through">{fmtGs(MATRICULA_GS)}</span>
                        <span className="font-semibold text-[#1D4ED8]">Gratis</span>
                      </>
                    ) : (
                      fmtGs(MATRICULA_GS)
                    )}
                  </span>
                </div>
                <div className="flex items-baseline justify-between gap-4 py-1.5">
                  <span className="text-[15px] text-[#5B636E]">Primera mensualidad</span>
                  <span className="text-[15px]">{fmtGs(turma.mensualidad)}</span>
                </div>
                <div className="mt-2 flex items-baseline justify-between gap-4 border-t border-[#E3E8F2] pt-3">
                  <span className="text-base font-semibold">Total a pagar hoy</span>
                  <span className="text-2xl font-bold tracking-tight">{fmtGs(total)}</span>
                </div>
              </div>

              <ul className="mt-5 grid gap-2.5 text-[15px] text-[#3A414A]">
                <Punto>Los meses siguientes pagás {fmtGs(turma.mensualidad)} por mes.</Punto>
                <Punto>Te enviamos tu recibo de pago por WhatsApp.</Punto>
                <Punto>Si no querés seguir, avisás por WhatsApp y no pagás el mes siguiente.</Punto>
                {matricula === 0 && <Punto>La matrícula gratis es por tiempo limitado.</Punto>}
              </ul>
            </Paso>
          )}

          {paso === 4 && (
            <Paso t="Tus datos" a="Los usamos solo para confirmar tu lugar y avisarte de las clases.">
              <div className="grid gap-4">
                <Campo etiqueta="Nombre y apellido">
                  <input className={campo} placeholder="Juan Pérez" value={nombre} onChange={(e) => setNombre(e.target.value)} autoComplete="name" />
                </Campo>
                <Campo etiqueta="WhatsApp" ayuda="Con código de país. Por acá te confirmamos.">
                  <input className={campo} placeholder="+595 981 123 456" type="tel" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} autoComplete="tel" />
                </Campo>
                <Campo etiqueta="Email">
                  <input className={campo} placeholder="juan@gmail.com" type="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
                </Campo>
              </div>
            </Paso>
          )}

          {paso === 5 && turma && (
            <Paso t="Hacé la transferencia" a="Abrí la app de tu banco o billetera y transferí el monto exacto a este alias.">
              <div className="rounded-2xl border border-[#E3E8F2] p-5">
                <p className="text-sm text-[#5B636E]">Monto</p>
                <p className="mt-0.5 text-3xl font-bold tracking-tight">{fmtGs(total)}</p>
                <div className="my-5 h-px bg-[#EBEFF6]" />
                <p className="text-sm text-[#5B636E]">Alias</p>
                <div className="mt-1 flex items-center justify-between gap-3">
                  <p className="break-all text-2xl font-bold tracking-tight">{ACADEMIA_INSCRIPCION_PAGO.alias}</p>
                  <button type="button" onClick={copiar} className={`shrink-0 rounded-xl px-4 py-2.5 text-sm font-semibold transition ${copiado ? "bg-[#EAF0FF] text-[#1D4ED8]" : "bg-[#F1F2F4] text-[#0D2B6B] hover:bg-[#E3E8F2]"}`}>
                    {copiado ? "Copiado" : "Copiar"}
                  </button>
                </div>
                <p className="mt-2 text-sm text-[#5B636E]">Titular: {TITULAR}</p>
              </div>

              <div className="mt-4 flex gap-3 rounded-2xl bg-[#F3F6FC] p-4">
                <Escudo className="mt-0.5 h-5 w-5 shrink-0 text-[#1D4ED8]" />
                <p className="text-sm leading-relaxed text-[#3A414A]">
                  El pago va directo a la cuenta de {TITULAR}, profesor de la academia. Nunca te vamos a pedir tarjeta, claves ni códigos.
                </p>
              </div>
              <p className="mt-4 text-sm leading-relaxed text-[#5B636E]">Cuando termines, guardá la captura del comprobante. La subís en el próximo paso.</p>
            </Paso>
          )}

          {paso === 6 && (
            <Paso t="Subí el comprobante" a="Es la captura que te da el banco al terminar la transferencia.">
              <input id="ia-archivo" type="file" accept="image/*,application/pdf" onChange={(e) => setArchivo(e.target.files?.[0] ?? null)} className="sr-only" />
              <label
                htmlFor="ia-archivo"
                className={`flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-5 py-10 text-center transition ${archivo ? "border-[#1D4ED8] bg-[#F2F6FF]" : "border-[#D9DDE2] hover:border-[#2F6BFF]"}`}
              >
                {archivo ? <Check className="h-7 w-7 text-[#1D4ED8]" /> : <Subir className="h-7 w-7 text-[#5B636E]" />}
                <span className="mt-3 text-base font-semibold">{archivo ? "Comprobante cargado" : "Tocá para elegir la captura"}</span>
                <span className="mt-1 max-w-full break-all text-sm text-[#5B636E]">{archivo ? archivo.name : "Foto, captura o PDF"}</span>
                {archivo && <span className="mt-2 text-sm font-medium text-[#1D4ED8]">Tocá para cambiarlo</span>}
              </label>
              <p className="mt-4 text-sm leading-relaxed text-[#5B636E]">Subí solo el comprobante del pago. Lo revisamos y te enviamos por WhatsApp la confirmación de tu lugar y tu recibo de pago.</p>
            </Paso>
          )}

          {error && <p className="mt-5 rounded-xl bg-[#FDECEC] px-4 py-3 text-[15px] leading-snug text-[#B42318]">{error}</p>}
        </div>

        {/* Barra inferior fija */}
        <div className="fixed inset-x-0 bottom-0 z-20 border-t border-[#EBEFF6] bg-white/95 backdrop-blur">
          <div className="mx-auto max-w-md px-5 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3">
            {paso === 6 ? (
              <button type="button" onClick={enviar} disabled={!archivo || enviando} className={`${btnPrimario} w-full`}>
                {enviando ? "Enviando…" : "Enviar inscripción"}
              </button>
            ) : paso === 1 || paso === 2 ? (
              <p className="py-3 text-center text-[15px] text-[#8A929C]">{paso === 1 ? "Tocá un nivel para seguir" : "Tocá un horario para seguir"}</p>
            ) : (
              <button type="button" onClick={() => ir(paso + 1)} disabled={!puedeSeguir} className={`${btnPrimario} w-full`}>
                {paso === 5 ? "Ya transferí" : "Continuar"}
              </button>
            )}
          </div>
        </div>
      </Marco>
    );
  }

  // ---------- Página de venta ----------
  return (
    <Marco>
      {/* Hero */}
      <section className="relative overflow-hidden">
        <div aria-hidden className="pointer-events-none absolute inset-0 opacity-60 [background-image:linear-gradient(#E4ECFA_1px,transparent_1px),linear-gradient(90deg,#E4ECFA_1px,transparent_1px)] [background-size:44px_44px] [mask-image:radial-gradient(ellipse_at_30%_20%,black,transparent_75%)]" />
        <div className="relative mx-auto grid max-w-6xl gap-10 px-6 pb-0 pt-8 md:grid-cols-[1fr_1fr] md:items-end md:gap-6 md:pt-14">
          <div className="text-center md:self-center md:pb-10 md:text-left">
            <Logo />
            <h1 className="mx-auto mt-8 max-w-md text-[clamp(1.75rem,7.4vw,2.9rem)] font-normal leading-[1.15] tracking-[-0.025em] text-[#0D2B6B] md:mx-0">
              Aprendé barbería en persona, con Aaron Dalla Rosa
            </h1>
            <p className="mx-auto mt-5 max-w-md text-[15px] leading-relaxed text-[#56627A] md:mx-0">
              Clases <strong className="font-semibold text-[#0D2B6B]">presenciales en Ciudad del Este</strong>, en grupos chicos y con un profesor al lado. Las clases empiezan la{" "}
              <strong className="font-semibold text-[#0D2B6B]">semana del {INICIO_CLASES.dia} de {INICIO_CLASES.mes}</strong>.
            </p>
            <div className="mx-auto mt-8 grid max-w-sm gap-3 md:mx-0">
              <button type="button" onClick={() => abrir()} className={btnPrimario}>
                Quiero inscribirme
              </button>
              {matricula === 0 && (
                <p className="text-[13px] text-[#56627A]">
                  Matrícula <span className="line-through">{fmtGs(MATRICULA_GS)}</span> <strong className="font-semibold text-[#1F5FD1]">gratis</strong> por tiempo limitado
                </p>
              )}
            </div>
          </div>

          {/* Composición: bloques azules + Aaron recortado, apoyados sobre una misma base (sin degradé sobre la foto) */}
          <div className="relative mx-auto h-[400px] w-full max-w-[380px] md:h-[540px] md:max-w-none">
            <div className="absolute bottom-0 left-[12%] top-0 w-[50%] overflow-hidden rounded-t-2xl bg-[#1F55CF]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/academia/fachada.jpg" alt="" className="h-full w-full object-cover opacity-25 mix-blend-luminosity" />
              <div className="absolute inset-0 bg-gradient-to-b from-[#3D7BF0]/40 to-[#143FA8]/60" />
            </div>
            <div className="absolute bottom-0 right-[6%] top-[18%] w-[36%] rounded-t-2xl bg-[#BFD3FA]" />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/aaron/retrato-recorte.webp" alt="Aaron Dalla Rosa" className="absolute bottom-0 left-1/2 h-[95%] w-auto -translate-x-1/2 object-contain object-bottom" />
            <div className="absolute inset-x-0 -bottom-px h-px bg-[#1F55CF]" />
          </div>
        </div>
        <div className="mx-auto max-w-6xl px-6">
          <div className="h-px bg-gradient-to-r from-transparent via-[#3E7BE6] to-transparent" />
        </div>
      </section>

      {/* Niveles */}
      <section className="mx-auto max-w-6xl px-6 py-16">
        <Titulo2>Elegí el nivel que va con vos</Titulo2>
        <div className="mt-9 grid gap-4 md:grid-cols-3">
          {ORDEN.map((x) => {
            const dest = x === "avanzado";
            return (
              <button
                key={x}
                type="button"
                onClick={() => abrir(x)}
                className={`flex flex-col rounded-xl p-6 text-left transition hover:-translate-y-0.5 ${
                  dest
                    ? "bg-gradient-to-br from-[#4F8AEC] to-[#1543B0] text-white shadow-[0_18px_40px_-14px_rgba(21,67,176,0.55)]"
                    : "bg-white shadow-[0_2px_4px_rgba(13,43,107,0.04),0_10px_30px_-10px_rgba(13,43,107,0.18)] ring-1 ring-[#E8EEF8]"
                }`}
              >
                <IconoCirculo claro={dest}>
                  <Tijera className="h-5 w-5" />
                </IconoCirculo>
                <span className={`mt-5 text-[17px] font-medium ${dest ? "text-white" : "text-[#0D2B6B]"}`}>{NIVELES[x].nombre}</span>
                <span className={`mt-1 text-sm leading-relaxed ${dest ? "text-white/80" : "text-[#56627A]"}`}>{FRASE[x]}</span>
                <ul className={`mt-4 grid gap-1.5 text-[13px] leading-relaxed ${dest ? "text-white/85" : "text-[#56627A]"}`}>
                  {NIVELES[x].aprenderas.slice(0, 3).map((a) => (
                    <li key={a} className="flex gap-2">
                      <span className={`mt-[7px] h-1 w-1 shrink-0 rounded-full ${dest ? "bg-white" : "bg-[#3E7BE6]"}`} />
                      {a}
                    </li>
                  ))}
                </ul>
                <span className={`mt-auto flex items-center justify-between pt-6 ${dest ? "text-white" : "text-[#0D2B6B]"}`}>
                  <span className="text-[17px] font-semibold">
                    {fmtGs(NIVELES[x].mensualidad)}
                    <span className={`text-[13px] font-normal ${dest ? "text-white/70" : "text-[#8A96AD]"}`}> /mes</span>
                  </span>
                  <span className={`text-sm font-medium ${dest ? "text-white" : "text-[#1F5FD1]"}`}>Elegir ›</span>
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Quién es Aaron: bloque azul */}
      <section className="relative overflow-hidden bg-gradient-to-br from-[#5C95EE] via-[#2559CC] to-[#0F3A9E] text-white">
        <div aria-hidden className="absolute left-1/2 top-0 h-5 w-10 -translate-x-1/2 rounded-b-full bg-white" />
        <div className="mx-auto grid max-w-6xl md:grid-cols-[1fr_1.1fr] md:items-end">
          <div className="relative order-2 h-[380px] md:order-1 md:h-[560px]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/aaron/retrato-recorte.webp" alt="" aria-hidden className="absolute bottom-0 left-[-12%] h-[92%] w-auto opacity-20 blur-[1px]" />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/aaron/retrato-recorte.webp" alt="Aaron Dalla Rosa" className="absolute bottom-0 left-1/2 h-[98%] w-auto -translate-x-1/2 drop-shadow-[0_20px_40px_rgba(5,20,60,0.45)]" />
          </div>
          <div className="order-1 px-6 pb-4 pt-16 md:order-2 md:py-20">
            <Titulo2 claro>Quién es Aaron Dalla Rosa</Titulo2>
            <div className="mt-6 grid max-w-lg gap-4 text-[15px] leading-relaxed text-white/85">
              <p>Aaron es barbero y educador, fundador de La Nueva Ola Academy en Ciudad del Este.</p>
              <p>Enseña a barberos que recién empiezan y a profesionales que quieren subir de nivel, con un método paso a paso y práctica real en el salón.</p>
              <p>En la academia vas a aprender sus técnicas en persona, en grupos chicos, con un profesor que te corrige en el momento.</p>
            </div>
          </div>
        </div>
      </section>

      {/* La academia */}
      <section className="mx-auto max-w-6xl px-6 py-16">
        <div className="grid gap-8 md:grid-cols-2 md:items-center">
          <div>
            <Titulo2>Una academia de verdad</Titulo2>
            <p className="mt-4 max-w-md text-[15px] leading-relaxed text-[#56627A]">
              Practicás con máquina y tijera en nuestro salón de Ciudad del Este. Nada de videos sueltos: <strong className="font-semibold text-[#0D2B6B]">corte real, en grupo chico</strong>, una vez por semana en el día y horario que elijas.
            </p>
            <a href={EVENTO.mapsUrl} target="_blank" rel="noreferrer" className="mt-5 inline-flex items-center gap-2 text-sm font-medium text-[#1F5FD1] hover:underline">
              <Pin className="h-4 w-4" /> Ver ubicación en el mapa
            </a>
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/academia/fachada.jpg" alt="Salón de la LNO Academy" className="aspect-[4/3] w-full rounded-xl object-cover shadow-[0_20px_50px_-20px_rgba(13,43,107,0.45)]" />
        </div>
      </section>

      {/* Cómo te inscribís */}
      <section className="bg-[#F5F8FD]">
        <div className="mx-auto max-w-6xl px-6 py-16">
          <Titulo2>Cómo te inscribís</Titulo2>
          <p className="mt-3 text-[15px] text-[#56627A]">Todo desde el celular, en unos 3 minutos.</p>
          <ol className="mt-9 grid gap-4 md:grid-cols-3">
            {[
              ["Elegís nivel y horario", "Al elegir, ves la fecha exacta de tu primera clase."],
              ["Transferís la primera cuota", `Directo a la cuenta de ${TITULAR}, por alias.`],
              ["Subís el comprobante", "Confirmamos tu lugar y te enviamos tu recibo por WhatsApp."],
            ].map(([t, d], i) => (
              <li key={t} className="rounded-xl bg-white p-6 shadow-[0_10px_30px_-12px_rgba(13,43,107,0.18)] ring-1 ring-[#E8EEF8]">
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-[#6FA4F2] to-[#1A4BB8] text-sm font-semibold text-white">{i + 1}</span>
                <p className="mt-4 text-base font-medium text-[#0D2B6B]">{t}</p>
                <p className="mt-1 text-sm leading-relaxed text-[#56627A]">{d}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Confianza */}
      <section className="mx-auto max-w-6xl px-6 py-16">
        <Titulo2>Inscribite tranquilo</Titulo2>
        <div className="mt-9 grid gap-x-8 gap-y-7 md:grid-cols-2">
          {CONFIANZA.map(({ ic: Ico, t, d }) => (
            <div key={t} className="flex gap-4">
              <IconoCirculo>
                <Ico className="h-5 w-5" />
              </IconoCirculo>
              <div>
                <p className="text-base font-medium text-[#0D2B6B]">{t}</p>
                <p className="mt-1 text-sm leading-relaxed text-[#56627A]">{d}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Alumnos */}
      <section className="relative overflow-hidden bg-gradient-to-br from-[#5C95EE] via-[#2559CC] to-[#0F3A9E] text-white">
        <div aria-hidden className="absolute left-1/2 top-0 h-5 w-10 -translate-x-1/2 rounded-b-full bg-white" />
        <div className="mx-auto grid max-w-6xl gap-10 px-6 py-16 md:grid-cols-[1fr_1fr] md:items-center">
          <div>
            <Titulo2 claro>Lo que dicen los alumnos</Titulo2>
            <p className="mt-4 max-w-md text-[15px] leading-relaxed text-white/80">Alumnos de Aaron cuentan cómo les cambió la forma de trabajar. Miralo antes de decidir.</p>
          </div>
          <video className="mx-auto aspect-[9/16] w-full max-w-[290px] rounded-xl bg-black object-cover shadow-[0_30px_60px_-20px_rgba(5,20,60,0.6)]" controls playsInline preload="none" poster="/academia/testimonios.jpg" src="/academia/testimonios.mp4" />
        </div>
      </section>

      {/* Preguntas */}
      <section className="mx-auto max-w-3xl px-6 py-16">
        <Titulo2>Preguntas frecuentes</Titulo2>
        <div className="mt-8 divide-y divide-[#E8EEF8] border-y border-[#E8EEF8]">
          {PREGUNTAS.map(([q, r]) => (
            <details key={q} className="group py-4">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-[15px] font-medium text-[#0D2B6B]">
                {q}
                <span className="text-xl font-light text-[#3E7BE6] transition group-open:rotate-45">+</span>
              </summary>
              <p className="mt-2 text-sm leading-relaxed text-[#56627A]">{r}</p>
            </details>
          ))}
        </div>
      </section>

      {/* Cierre */}
      <section className="mx-auto max-w-6xl px-6 pb-14">
        <div className="grid gap-8 rounded-2xl bg-[#F5F8FD] p-7 md:grid-cols-2 md:items-center md:p-12">
          <div>
            <Titulo2>Tu lugar en 2027 empieza acá</Titulo2>
            <p className="mt-3 max-w-md text-[15px] leading-relaxed text-[#56627A]">Clases desde la semana del {INICIO_CLASES.dia} de {INICIO_CLASES.mes}. Cada horario tiene lugares limitados.</p>
          </div>
          <div className="grid gap-3">
            <button type="button" onClick={() => abrir()} className={btnPrimario}>
              Quiero inscribirme
            </button>
            <a href={wa(MSG_DUDA)} target="_blank" rel="noreferrer" className={btnSecundario}>
              <WhatsIcon className="mr-2 h-5 w-5 text-[#25D366]" /> Tengo una duda
            </a>
            <p className="flex items-center justify-center gap-1.5 text-xs text-[#8A96AD]">
              <Candado className="h-3.5 w-3.5" /> Tus datos están protegidos. Pago directo, sin tarjeta.
            </p>
          </div>
        </div>
      </section>

      <footer className="mx-auto max-w-6xl px-6 pb-24">
        <div className="h-px bg-gradient-to-r from-transparent via-[#3E7BE6] to-transparent" />
        <div className="flex flex-col items-center gap-3 py-7 text-center md:flex-row md:justify-between md:text-left">
          <Logo chico />
          <p className="text-xs leading-relaxed text-[#8A96AD]">La Nueva Ola Academy · Academia presencial de barbería · Ciudad del Este, Paraguay</p>
        </div>
      </footer>

      <a
        href={wa(MSG_DUDA)}
        target="_blank"
        rel="noreferrer"
        aria-label="Escribinos por WhatsApp"
        className="fixed bottom-4 right-4 z-30 flex h-12 w-12 items-center justify-center rounded-full bg-[#25D366] text-white shadow-[0_8px_24px_rgba(13,43,107,0.25)] transition hover:scale-105"
      >
        <WhatsIcon className="h-6 w-6" />
      </a>
    </Marco>
  );
}

function Logo({ chico }: { chico?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/logo-lno.png" alt="" className={chico ? "h-7 w-7 rounded-md" : "h-9 w-9 rounded-lg"} />
      <span className="text-left leading-tight">
        <span className={`block font-semibold tracking-tight text-[#1F5FD1] ${chico ? "text-sm" : "text-[17px]"}`}>La Nueva Ola</span>
        <span className="block text-[11px] text-[#8A96AD]">academy · Ciudad del Este</span>
      </span>
    </span>
  );
}

function Titulo2({ children, claro }: { children: React.ReactNode; claro?: boolean }) {
  return (
    <h2 className={`flex items-start gap-2.5 text-[clamp(1.5rem,5.6vw,2.1rem)] font-normal leading-[1.2] tracking-[-0.02em] ${claro ? "text-white" : "text-[#0D2B6B]"}`}>
      <span aria-hidden className={`mt-[0.45em] inline-block h-0 w-0 shrink-0 border-y-[6px] border-l-[9px] border-y-transparent ${claro ? "border-l-white" : "border-l-[#3E7BE6]"}`} />
      <span>{children}</span>
    </h2>
  );
}

function IconoCirculo({ children, claro }: { children: React.ReactNode; claro?: boolean }) {
  return (
    <span
      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full ${
        claro ? "bg-white/20 text-white ring-1 ring-white/40" : "bg-gradient-to-br from-[#6FA4F2] to-[#1A4BB8] text-white shadow-[0_6px_16px_-6px_rgba(26,75,184,0.7)]"
      }`}
    >
      {children}
    </span>
  );
}

const Tijera = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
    <circle cx="6" cy="6" r="3" />
    <circle cx="6" cy="18" r="3" />
    <path d="M20 4L8.1 15.9M14.5 14.5L20 20M8.1 8.1L12 12" />
  </svg>
);
const Candado = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
    <rect x="5" y="11" width="14" height="10" rx="2" />
    <path d="M8 11V7a4 4 0 018 0v4" />
  </svg>
);

const FRASE: Record<Nivel, string> = {
  iniciante: "Nunca cortaste o recién estás empezando.",
  avanzado: "Ya cortás y querés subir de nivel y cobrar más.",
  educador: "Sos barbero avanzado y querés aprender a enseñar.",
};

const PREGUNTAS: [string, string][] = [
  ["¿Las clases son presenciales?", "Sí. Todas las clases son en nuestro salón de Ciudad del Este, con profesor y práctica real."],
  ["¿Cuándo empiezan?", `La semana del ${INICIO_CLASES.dia} de ${INICIO_CLASES.mes}. Al elegir tu horario ves la fecha exacta de tu primera clase.`],
  ["¿Qué pago hoy?", "Solo la primera mensualidad. Mientras dure la promoción, la matrícula es gratis."],
  ["¿Necesito llevar herramientas?", "Escribinos por WhatsApp antes de empezar y te contamos qué traer según tu nivel."],
  ["¿Puedo dejar cuando quiera?", "Sí. Pagás mes a mes, sin contrato. Avisás por WhatsApp y no pagás el mes siguiente."],
  ["¿Cómo sé que mi inscripción quedó?", "Después de subir el comprobante te escribimos por WhatsApp para confirmar tu lugar y tu horario, y te enviamos tu recibo de pago."],
];

/* ---------- piezas ---------- */

function Marco({ children }: { children: React.ReactNode }) {
  return <div className="min-h-[100svh] bg-white font-sans text-[#0D2B6B] antialiased">{children}</div>;
}

function Paso({ t, a, children }: { t: string; a?: string; children: React.ReactNode }) {
  return (
    <section>
      <h1 className="text-[1.75rem] font-normal leading-tight tracking-[-0.02em] text-[#0D2B6B]">{t}</h1>
      {a && <p className="mb-6 mt-2 text-[15px] leading-relaxed text-[#5B636E]">{a}</p>}
      {children}
    </section>
  );
}

function Opcion({ activo, disabled, onClick, children }: { activo?: boolean; disabled?: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      aria-pressed={activo}
      className={`w-full rounded-2xl border p-4 text-left transition active:scale-[0.995] disabled:cursor-not-allowed disabled:opacity-50 ${
        activo ? "border-[#2F6BFF] bg-[#F2F6FF] ring-1 ring-[#2F6BFF]" : "border-[#E3E8F2] bg-white hover:border-[#9AA1AB]"
      }`}
    >
      {children}
    </button>
  );
}

function Fila({ k, v, ultimo }: { k: string; v: string; ultimo?: boolean }) {
  return (
    <div className={`flex items-baseline justify-between gap-4 py-2.5 ${ultimo ? "" : "border-b border-[#EBEFF6]"}`}>
      <span className="text-[15px] text-[#5B636E]">{k}</span>
      <span className="text-right text-[15px] font-semibold">{v}</span>
    </div>
  );
}

function Punto({ children }: { children: React.ReactNode }) {
  return (
    <li className="flex gap-2.5">
      <Check className="mt-[3px] h-4 w-4 shrink-0 text-[#1D4ED8]" />
      <span className="leading-snug">{children}</span>
    </li>
  );
}

function Campo({ etiqueta, ayuda, children }: { etiqueta: string; ayuda?: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[15px] font-medium">{etiqueta}</span>
      {children}
      {ayuda && <span className="mt-1.5 block text-sm text-[#8A929C]">{ayuda}</span>}
    </label>
  );
}

type Ic = { className?: string };
const Check = ({ className }: Ic) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
    <path d="M5 12.5l4.5 4.5L19 7.5" />
  </svg>
);
const Flecha = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4" aria-hidden>
    <path d="M15 18l-6-6 6-6" />
  </svg>
);
const Escudo = ({ className }: Ic) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
    <path d="M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6l7-3z" />
    <path d="M9 12l2 2 4-4" />
  </svg>
);
const Reloj = ({ className }: Ic) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7v5l3 2" />
  </svg>
);
const Pin = ({ className }: Ic) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
    <path d="M12 21s-7-6.2-7-11.5A7 7 0 0119 9.5C19 14.8 12 21 12 21z" />
    <circle cx="12" cy="9.5" r="2.5" />
  </svg>
);
const Subir = ({ className }: Ic) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
    <path d="M12 16V4M7 9l5-5 5 5M5 20h14" />
  </svg>
);
const WhatsIcon = ({ className }: Ic) => (
  <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden>
    <path d="M12 2a10 10 0 00-8.6 15.1L2 22l5-1.3A10 10 0 1012 2zm0 18.2a8.2 8.2 0 01-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1112 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8s-.4-.1-.6.1-.6.8-.8 1-.3.2-.5.1a6.7 6.7 0 01-3.3-2.9c-.3-.4.3-.4.8-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 00-.7.3 3 3 0 00-.9 2.2 5.2 5.2 0 001.1 2.7 11.8 11.8 0 004.5 4c1.7.7 2.3.8 3.2.6a2.7 2.7 0 001.8-1.2 2.2 2.2 0 00.1-1.2c0-.1-.2-.2-.4-.3z" />
  </svg>
);

const Recibo = ({ className }: Ic) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
    <path d="M6 3h12v18l-3-2-3 2-3-2-3 2V3z" />
    <path d="M9 8h6M9 12h6M9 16h3" />
  </svg>
);

const CONFIANZA = [
  { ic: Escudo, t: "Pago directo y seguro", d: `Transferís a la cuenta de ${TITULAR}. Nunca pedimos tarjeta, claves ni códigos.` },
  { ic: Reloj, t: "Sin contrato", d: "Pagás mes a mes. Si no querés seguir, avisás por WhatsApp y no pagás el mes siguiente." },
  { ic: Recibo, t: "Recibo de cada pago", d: "Después de cada pago te enviamos tu recibo por WhatsApp, con tu nombre, tu turma y el monto." },
  { ic: WhatsIcon, t: "Personas reales", d: "Cualquier duda, antes o después de inscribirte, te responde nuestro equipo por WhatsApp." },
];
