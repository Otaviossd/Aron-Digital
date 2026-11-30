import type { Metadata } from "next";
import Rastreo from "@/components/Rastreo";
import Aparece from "@/components/Aparece";
import FormEvento from "@/components/FormEvento";
import { BRAND, EVENTO } from "@/lib/config";
import { FOTOS } from "@/lib/fotos";

export const metadata: Metadata = {
  title: `Clase gratis presencial · ${EVENTO.fechaTexto} | ${BRAND}`,
  description: `Clase gratuita y presencial en la LNO Academy: cortes exclusivos en vivo, brindes y sorteo de máquinas Viggo. Para quien recién empieza y para quien ya corta y quiere profesionalizarse.`,
};

const PARA_QUIEN = [
  {
    t: "Recién empezás",
    d: "No sabés nada todavía y querés una base real, de la mano de alguien que enseña lo que hace todos los días. Vas a salir con el primer paso claro.",
  },
  {
    t: "Ya cortás y querés dar el salto",
    d: "Sabés lo básico pero querés cortes más avanzados, verte más profesional y empezar a ganar más con la tijera. Esta clase es para subir de nivel.",
  },
];

const INCLUYE = [
  { t: "Cortes exclusivos, en vivo", d: "Aaron corta en vivo, en frente tuyo, técnicas que no enseña en redes." },
  { t: "Brindes para todos", d: "Regalos para quienes vengan a la clase." },
  { t: "Sorteo de máquinas Viggo", d: "Se sortean entre las personas que estén presentes en la clase. Si no venís, no participás." },
  { t: "Grupo exclusivo de WhatsApp", d: "Ahí avisamos la dirección exacta, el horario y todo lo del día del evento." },
];

export default function ClaseGratisPage() {
  return (
    <main className="touch-pan-y overflow-x-clip">
      <Rastreo path="/clase-gratis" />

      {/* Hero */}
      <section className="relative isolate overflow-hidden">
        <div aria-hidden="true" className="absolute inset-0 -z-10">
          <div className="rejilla absolute inset-0" />
          <div className="luz respirar absolute -right-40 -top-24 h-[48rem] w-[48rem] [--luz:rgba(57,255,126,0.28)]" />
          <div className="luz absolute -left-56 top-[26rem] h-[38rem] w-[38rem] [--luz:rgba(34,211,238,0.12)]" />
          <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-bg to-transparent" />
        </div>

        <nav className="mx-auto flex max-w-6xl items-center px-6 py-6">
          <span className="text-sm font-semibold tracking-tight">{BRAND}</span>
        </nav>

        <div className="mx-auto grid max-w-6xl items-center gap-10 px-6 pb-16 pt-6 lg:grid-cols-[1.05fr_.95fr] lg:pb-24 lg:pt-10">
          <div className="cristal escalonado relative order-2 overflow-hidden rounded-3xl p-7 sm:p-10 lg:order-1">
            <div className="absolute inset-x-8 top-0 h-px bg-gradient-to-r from-transparent via-accent to-transparent" />
            <p className="mb-5 inline-flex w-fit items-center gap-2 rounded-full border border-accent/30 bg-accent/10 px-3.5 py-1.5 text-xs font-medium text-accent">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-accent opacity-70" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-accent" />
              </span>
              Clase 100% gratis · {EVENTO.fechaTexto}
            </p>
            <h1 className="fuente-display text-[clamp(2.2rem,6vw,3.8rem)]">
              Aprendé cortes <span className="texto-luz">exclusivos.</span> En vivo, con Aaron.
            </h1>
            <p className="mt-5 max-w-lg text-base leading-relaxed text-muted sm:text-lg">
              Una clase presencial y gratuita en la LNO Academy, para quien recién empieza y para quien ya corta y
              quiere profesionalizarse. Hay brindes para todos y sorteamos máquinas Viggo.
            </p>

            <div className="mt-5 max-w-lg rounded-2xl border border-accent/40 bg-accent/10 px-5 py-4">
              <p className="text-base font-semibold tracking-tight text-accent">🎁 El sorteo es solo para quienes estén presentes.</p>
              <p className="mt-1 text-sm leading-relaxed text-muted">
                Anotarte no alcanza: los ganadores se sortean en la clase, entre las personas que estén en la sala. Si no venís el {EVENTO.fechaTexto.toLowerCase()}, no participás.
              </p>
            </div>

            <div className="mt-6 flex flex-wrap gap-3 text-sm">
              <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3">
                <span className="text-accent">📅</span>
                <span className="font-medium">{EVENTO.fechaTexto}</span>
              </div>
              <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3">
                <span className="text-accent">⏰</span>
                <span className="font-medium">{EVENTO.horaTexto}</span>
              </div>
              <a
                href={EVENTO.mapsUrl}
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3 underline-offset-4 hover:underline"
              >
                <span className="text-accent">📍</span>
                <span className="font-medium">{EVENTO.lugar}</span>
              </a>
            </div>

            <div id="reservar" className="mt-8 max-w-md scroll-mt-8">
              <FormEvento id="hero" />
            </div>
          </div>

          <div className="relative order-1 mx-auto w-full max-w-md lg:order-2 lg:max-w-none">
            <div
              aria-hidden="true"
              className="respirar absolute left-1/2 top-1/2 h-[30rem] w-[30rem] max-w-[140%] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(closest-side,rgba(57,255,126,.45),rgba(57,255,126,.18)_45%,rgba(57,255,126,.05)_72%,transparent)]"
            />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={FOTOS.academiaFachada}
              alt="LNO Academy by Viggo"
              width={958}
              height={1280}
              fetchPriority="high"
              className="relative z-10 mx-auto h-auto max-h-[22rem] w-auto max-w-full rounded-3xl object-cover shadow-[0_30px_80px_-30px_rgba(0,0,0,.8)] sm:max-h-[28rem] lg:max-h-[38rem]"
            />
            <div className="cristal absolute -bottom-5 left-4 z-20 flotar rounded-2xl px-4 py-3 text-sm sm:-left-4">
              <p className="text-lg font-semibold tracking-tight text-accent">+{EVENTO.metaInscritos}</p>
              <p className="text-xs text-muted">personas en la Academy</p>
            </div>
            <div className="cristal absolute -top-4 right-4 z-20 flotar-lento rounded-2xl px-4 py-3 text-sm sm:-right-4">
              <p className="text-sm font-medium">Sorteo de máquinas</p>
              <p className="text-xs font-medium text-accent">Solo para los presentes</p>
            </div>
          </div>
        </div>
      </section>

      {/* Para quién es */}
      <section className="relative border-y border-white/10 bg-white/[0.015]">
        <div className="relative mx-auto max-w-6xl px-6 py-24">
          <Aparece>
            <h2 className="fuente-display text-[clamp(1.8rem,4.5vw,2.8rem)]">
              Es para vos, <span className="texto-luz">empezando o ya profesional.</span>
            </h2>
            <p className="mt-3 max-w-lg text-muted">
              Ya no es solo una barbería: la LNO Academy es una escuela, abierta a los dos caminos.
            </p>
          </Aparece>
          <div className="mt-12 grid gap-4 sm:grid-cols-2">
            {PARA_QUIEN.map((p, n) => (
              <Aparece key={p.t} retraso={n * 90}>
                <div className="cristal h-full rounded-2xl p-7">
                  <span className="mb-4 flex h-9 w-9 items-center justify-center rounded-xl border border-accent/30 bg-accent/10 text-sm font-semibold text-accent">
                    {n + 1}
                  </span>
                  <h3 className="text-lg font-medium tracking-tight">{p.t}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted">{p.d}</p>
                </div>
              </Aparece>
            ))}
          </div>
        </div>
      </section>

      {/* Qué incluye */}
      <section className="mx-auto max-w-6xl px-6 py-24">
        <Aparece>
          <h2 className="fuente-display text-[clamp(1.8rem,4.5vw,2.8rem)]">
            Lo que te llevás <span className="texto-luz">ese día.</span>
          </h2>
        </Aparece>
        <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {INCLUYE.map((i, n) => (
            <Aparece key={i.t} retraso={n * 70}>
              <div className="cristal group relative h-full overflow-hidden rounded-2xl p-6 transition duration-300 hover:-translate-y-1 hover:border-accent/40 hover:shadow-[0_20px_60px_-20px_rgba(57,255,126,.35)]">
                <h3 className="font-medium tracking-tight">{i.t}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted">{i.d}</p>
              </div>
            </Aparece>
          ))}
        </div>
      </section>

      {/* Detalles + CTA final */}
      <section className="relative border-y border-white/10 bg-white/[0.015]">
        <div className="relative mx-auto max-w-4xl px-6 py-24 text-center">
          <Aparece>
            <h2 className="fuente-display text-[clamp(2rem,5vw,3.2rem)]">
              {EVENTO.fechaTexto}. <span className="texto-luz">En la LNO Academy.</span>
            </h2>
            <p className="mx-auto mt-4 max-w-xl leading-relaxed text-muted">
              Cupos limitados: buscamos juntar a {EVENTO.metaInscritos} personas ese día. Anotate gratis y entrá al
              grupo de WhatsApp del evento para recibir la dirección exacta y los avisos.
            </p>
            <div className="mx-auto mt-10 max-w-md text-left">
              <FormEvento id="final" />
            </div>
          </Aparece>
        </div>
      </section>

      <footer className="mx-auto max-w-6xl px-6 py-10 text-center text-xs text-faint">{BRAND}</footer>
    </main>
  );
}
