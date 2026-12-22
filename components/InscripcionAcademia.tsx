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
  "inline-flex items-center justify-center rounded-2xl bg-[#1D4ED8] px-6 py-4 text-base font-semibold text-white transition hover:bg-[#1A43BF] active:scale-[0.99] disabled:cursor-not-allowed disabled:bg-[#C9CDD3]";
const btnSecundario =
  "inline-flex items-center justify-center rounded-2xl border border-[#D9DDE2] bg-white px-5 py-4 text-base font-semibold text-[#0B1530] transition hover:border-[#2F6BFF] active:scale-[0.99]";
const campo =
  "w-full rounded-xl border border-[#D9DDE2] bg-white px-4 py-3.5 text-base text-[#0B1530] outline-none transition placeholder:text-[#9AA1AB] focus:border-[#2F6BFF] focus:ring-4 focus:ring-[#2F6BFF]/15";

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
      fbTrack("Lead", { content_name: turma.label, value: total, currency: "PYG" });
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
            <button type="button" onClick={() => ir(paso - 1)} className="-ml-2 inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-[15px] font-medium text-[#5B636E] hover:text-[#0B1530]">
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
                  <button type="button" onClick={copiar} className={`shrink-0 rounded-xl px-4 py-2.5 text-sm font-semibold transition ${copiado ? "bg-[#EAF0FF] text-[#1D4ED8]" : "bg-[#F1F2F4] text-[#0B1530] hover:bg-[#E3E8F2]"}`}>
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
      {/* Hero azul marino */}
      <section className="relative overflow-hidden bg-[#071330] text-white">
        <div aria-hidden className="pointer-events-none absolute -right-32 -top-40 h-[28rem] w-[28rem] rounded-full bg-[#2F6BFF]/30 blur-[110px]" />
        <div aria-hidden className="pointer-events-none absolute -bottom-40 -left-24 h-80 w-80 rounded-full bg-[#1D4ED8]/25 blur-[100px]" />
        <nav className="relative mx-auto flex max-w-5xl items-center justify-between px-5 py-4">
          <span className="flex items-center gap-2.5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo-lno.png" alt="" className="h-8 w-8 rounded-lg" />
            <span className="text-[15px] font-semibold">La Nueva Ola Academy</span>
          </span>
          <a href={wa(MSG_DUDA)} target="_blank" rel="noreferrer" className="rounded-full border border-white/15 px-3.5 py-1.5 text-sm font-medium text-white/80 hover:text-white">
            Contacto
          </a>
        </nav>

        <div className="relative mx-auto grid max-w-5xl gap-8 px-5 pb-10 pt-3 md:grid-cols-[1.1fr_1fr] md:items-center md:gap-12 md:pb-16 md:pt-8">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full border border-[#5B8CFF]/30 bg-[#2F6BFF]/15 px-3 py-1.5 text-[13px] font-medium text-[#BFD3FF]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#7EA6FF]" /> Inscripciones abiertas · desde el {INICIO_CLASES.dia} de {INICIO_CLASES.mes}
            </p>
            <h1 className="mt-5 text-[clamp(2rem,8.6vw,3.4rem)] font-bold leading-[1.05] tracking-[-0.03em]">
              Aprendé barbería en persona, con <span className="text-[#8FB2FF]">Aaron Dalla Rosa</span>.
            </h1>
            <p className="mt-4 max-w-lg text-base leading-relaxed text-white/70 md:text-[17px]">
              Clases presenciales en Ciudad del Este, en grupos chicos. Elegís tu nivel y horario, y en 3 minutos asegurás tu lugar.
            </p>
            <div className="mt-7 grid gap-3 sm:flex">
              <button type="button" onClick={() => abrir()} className={`${btnPrimario} shadow-[0_10px_30px_-8px_rgba(47,107,255,0.7)] sm:px-8`}>
                Inscribirme
              </button>
              <a href={wa(MSG_DUDA)} target="_blank" rel="noreferrer" className="inline-flex items-center justify-center rounded-2xl border border-white/15 bg-white/5 px-5 py-4 text-base font-semibold text-white transition hover:bg-white/10">
                <WhatsIcon className="mr-2 h-5 w-5 text-[#25D366]" /> Hablar por WhatsApp
              </a>
            </div>
            {matricula === 0 && (
              <p className="mt-4 text-sm text-white/60">
                Matrícula <span className="line-through">{fmtGs(MATRICULA_GS)}</span> <strong className="text-[#8FB2FF]">gratis</strong> por tiempo limitado.
              </p>
            )}
          </div>

          <div className="relative">
            <div className="relative overflow-hidden rounded-3xl bg-[#D9DCE1] ring-1 ring-white/10">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/aaron/retrato.jpg" alt="Aaron Dalla Rosa, profesor de la academia" className="aspect-[4/3] w-full object-cover object-[50%_18%] md:aspect-[4/5]" />
              <div className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-[#071330] to-transparent" />
              <div className="absolute inset-x-4 bottom-4 flex items-end justify-between gap-3">
                <div>
                  <p className="text-[15px] font-semibold">Aaron Dalla Rosa</p>
                  <p className="text-[13px] text-white/70">Barbero, educador y fundador de LNO</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Datos rápidos */}
      <section className="bg-[#F3F6FC]">
        <dl className="mx-auto grid max-w-5xl grid-cols-2 gap-2.5 px-5 py-6 md:grid-cols-4 md:gap-3 md:py-8">
          {[
            ["Modalidad", "Presencial"],
            ["Dónde", "Ciudad del Este"],
            ["Inicio", `Semana del ${INICIO_CLASES.dia}/01`],
            ["Desde", `${fmtGs(NIVELES.iniciante.mensualidad)}/mes`],
          ].map(([k, v]) => (
            <div key={k} className="rounded-2xl border border-[#DCE5F7] bg-white px-4 py-3.5">
              <dt className="text-[12px] font-medium text-[#2F5BD3]">{k}</dt>
              <dd className="mt-0.5 text-[15px] font-semibold md:text-base">{v}</dd>
            </div>
          ))}
        </dl>
      </section>

      {/* Niveles */}
      <section className="mx-auto max-w-5xl px-5 py-12 md:py-14">
        <h2 className="text-[clamp(1.6rem,6vw,2.2rem)] font-bold tracking-[-0.02em]">Elegí tu nivel</h2>
        <p className="mt-2 max-w-xl text-base leading-relaxed text-[#5B636E]">Tres niveles, según dónde estás hoy. Una clase por semana, siempre el mismo día y horario.</p>
        <div className="mt-7 grid gap-3 md:grid-cols-3">
          {ORDEN.map((x) => (
            <button key={x} type="button" onClick={() => abrir(x)} className="group relative flex flex-col overflow-hidden rounded-2xl border border-[#E3E8F2] bg-white p-5 pt-6 text-left shadow-[0_1px_2px_rgba(11,21,48,0.04)] transition hover:border-[#2F6BFF]">
              <span aria-hidden className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#1D4ED8] to-[#7EA6FF]" />
              <span className="text-lg font-semibold">{NIVELES[x].nombre}</span>
              <span className="mt-1 text-[15px] leading-snug text-[#5B636E]">{FRASE[x]}</span>
              <ul className="mt-4 grid gap-2 text-[15px] text-[#3A414A]">
                {NIVELES[x].aprenderas.slice(0, 3).map((a) => (
                  <Punto key={a}>{a}</Punto>
                ))}
              </ul>
              <span className="mt-auto flex items-center justify-between pt-5">
                <span className="text-lg font-bold">
                  {fmtGs(NIVELES[x].mensualidad)}
                  <span className="text-sm font-normal text-[#8A929C]">/mes</span>
                </span>
                <span className="rounded-full bg-[#EAF0FF] px-3.5 py-1.5 text-sm font-semibold text-[#1D4ED8] transition group-hover:bg-[#1D4ED8] group-hover:text-white">Elegir</span>
              </span>
            </button>
          ))}
        </div>
      </section>

      {/* La academia */}
      <section className="mx-auto max-w-5xl px-5 pb-12 md:pb-14">
        <div className="grid gap-3 md:grid-cols-[1.4fr_1fr]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/academia/fachada.jpg" alt="Salón de la LNO Academy en Ciudad del Este" className="aspect-[4/3] w-full rounded-3xl object-cover md:aspect-auto md:h-full" />
          <div className="flex flex-col justify-between gap-6 rounded-3xl bg-[#F3F6FC] p-6">
            <div>
              <h2 className="text-2xl font-bold tracking-[-0.02em]">Una academia de verdad</h2>
              <p className="mt-2 text-[15px] leading-relaxed text-[#5B636E]">
                Practicás con máquina y tijera en nuestro salón, con un profesor al lado. Nada de videos sueltos: corte real, en grupo chico.
              </p>
            </div>
            <a href={EVENTO.mapsUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 text-[15px] font-semibold underline-offset-4 hover:underline">
              <Pin className="h-4 w-4" /> Ver ubicación en el mapa
            </a>
          </div>
        </div>
      </section>

      {/* Cómo te inscribís */}
      <section className="relative overflow-hidden bg-[#071330] text-white">
        <div aria-hidden className="pointer-events-none absolute -right-24 top-10 h-72 w-72 rounded-full bg-[#2F6BFF]/25 blur-[100px]" />
        <div className="relative mx-auto max-w-5xl px-5 py-12 md:py-14">
          <h2 className="text-[clamp(1.6rem,6vw,2.2rem)] font-bold tracking-[-0.02em]">Cómo te inscribís</h2>
          <p className="mt-2 max-w-xl text-base leading-relaxed text-white/65">Todo desde el celular. Te lleva unos 3 minutos.</p>
          <ol className="mt-8 grid gap-6 md:grid-cols-3">
            {[
              ["Elegís nivel y horario", "Ves al instante qué día empieza tu primera clase."],
              ["Transferís a nuestro alias", `Solo la primera mensualidad, directo a la cuenta de ${TITULAR}.`],
              ["Subís el comprobante", "Lo revisamos, confirmamos tu lugar y te enviamos tu recibo por WhatsApp."],
            ].map(([t, d], i) => (
              <li key={t} className="flex gap-4 md:flex-col">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#2F6BFF] text-[15px] font-semibold shadow-[0_6px_18px_-4px_rgba(47,107,255,0.8)]">{i + 1}</span>
                <span>
                  <span className="block text-[17px] font-semibold">{t}</span>
                  <span className="mt-1 block text-[15px] leading-relaxed text-white/65">{d}</span>
                </span>
              </li>
            ))}
          </ol>
          <button type="button" onClick={() => abrir()} className="mt-10 inline-flex w-full items-center justify-center rounded-2xl bg-white px-8 py-4 text-base font-semibold text-[#0B1530] transition hover:bg-[#EAF0FF] sm:w-auto">
            Empezar inscripción
          </button>
        </div>
      </section>

      {/* Confianza */}
      <section className="mx-auto max-w-5xl px-5 py-12 md:py-14">
        <h2 className="text-[clamp(1.6rem,6vw,2.2rem)] font-bold tracking-[-0.02em]">Inscribite tranquilo</h2>
        <div className="mt-7 grid gap-3 md:grid-cols-2">
          {CONFIANZA.map(({ ic: Ico, t, d }) => (
            <div key={t} className="rounded-2xl border border-[#E3E8F2] p-5">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#EAF0FF] text-[#1D4ED8]">
                <Ico className="h-5 w-5" />
              </span>
              <p className="mt-4 text-[17px] font-semibold">{t}</p>
              <p className="mt-1 text-[15px] leading-relaxed text-[#5B636E]">{d}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Alumnos */}
      <section className="mx-auto max-w-5xl px-5 pb-12 md:pb-14">
        <div className="grid items-center gap-8 rounded-3xl bg-[#F3F6FC] p-5 md:grid-cols-[1fr_1.2fr] md:p-10">
          <video className="mx-auto aspect-[9/16] w-full max-w-[280px] rounded-2xl bg-black object-cover" controls playsInline preload="none" poster="/academia/testimonios.jpg" src="/academia/testimonios.mp4" />
          <div>
            <h2 className="text-2xl font-bold tracking-[-0.02em]">Lo que dicen los alumnos</h2>
            <p className="mt-2 text-[15px] leading-relaxed text-[#5B636E]">Alumnos de Aaron cuentan cómo les cambió la forma de trabajar. Miralo antes de decidir.</p>
          </div>
        </div>
      </section>

      {/* Preguntas */}
      <section className="mx-auto max-w-3xl px-5 pb-12 md:pb-14">
        <h2 className="text-[clamp(1.6rem,6vw,2.2rem)] font-bold tracking-[-0.02em]">Preguntas frecuentes</h2>
        <div className="mt-6 divide-y divide-[#EBEFF6] border-y border-[#EBEFF6]">
          {PREGUNTAS.map(([q, r]) => (
            <details key={q} className="group py-4">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-[17px] font-semibold">
                {q}
                <span className="text-xl font-normal text-[#8A929C] transition group-open:rotate-45">+</span>
              </summary>
              <p className="mt-2 text-[15px] leading-relaxed text-[#5B636E]">{r}</p>
            </details>
          ))}
        </div>
      </section>

      {/* Cierre */}
      <section className="mx-auto max-w-5xl px-5 pb-24">
        <div className="rounded-3xl border border-[#E3E8F2] p-7 text-center md:p-12">
          <h2 className="text-[clamp(1.6rem,6vw,2.2rem)] font-bold tracking-[-0.02em]">Tu lugar en 2027 empieza acá</h2>
          <p className="mx-auto mt-2 max-w-md text-base leading-relaxed text-[#5B636E]">Clases desde la semana del {INICIO_CLASES.dia} de {INICIO_CLASES.mes}. Cada horario tiene lugares limitados.</p>
          <button type="button" onClick={() => abrir()} className={`${btnPrimario} mt-6 w-full sm:w-auto sm:px-10`}>
            Inscribirme
          </button>
        </div>
      </section>

      {/* WhatsApp flotante */}
      <a
        href={wa(MSG_DUDA)}
        target="_blank"
        rel="noreferrer"
        aria-label="Escribinos por WhatsApp"
        className="fixed bottom-4 right-4 z-30 flex h-12 w-12 items-center justify-center rounded-full bg-[#25D366] text-white shadow-[0_8px_24px_rgba(17,20,24,0.18)] transition hover:scale-105"
      >
        <WhatsIcon className="h-6 w-6" />
      </a>
    </Marco>
  );
}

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
  return <div className="min-h-[100svh] bg-white font-sans text-[#0B1530] antialiased">{children}</div>;
}

function Paso({ t, a, children }: { t: string; a?: string; children: React.ReactNode }) {
  return (
    <section>
      <h1 className="text-[1.75rem] font-bold leading-tight tracking-[-0.02em]">{t}</h1>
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
