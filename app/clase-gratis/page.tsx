import type { Metadata } from "next";
import Rastreo from "@/components/Rastreo";
import Aparece from "@/components/Aparece";
import FormEvento from "@/components/FormEvento";
import CuentaEvento from "@/components/evento/CuentaEvento";
import { BRAND, EVENTO } from "@/lib/config";
import { FOTOS } from "@/lib/fotos";

export const metadata: Metadata = {
  title: `Clase gratis presencial · ${EVENTO.fechaTexto} | ${BRAND}`,
  description: `Clase gratuita y presencial en la LNO Academy: cortes exclusivos en vivo, comida y sorteo de 3 máquinas Viggo, tijeras y capa. Gratis: solo tenés que inscribirte. Para quien recién empieza y para quien ya corta y quiere profesionalizarse.`,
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

const PREMIOS = [
  { t: "3 máquinas Viggo", d: "Equipamiento profesional de la marca." },
  { t: "Tijeras", d: "Para empezar o mejorar tu kit." },
  { t: "Capa", d: "Para trabajar como en una barbería de verdad." },
];

const PASOS = [
  { t: "Inscribite gratis", d: "Con tu nombre, email y WhatsApp. No pagás nada." },
  { t: "Entrá al grupo de WhatsApp", d: "Ahí te mandamos la dirección exacta y todos los avisos." },
  { t: `Vení el ${EVENTO.fechaTexto.toLowerCase()}`, d: "Aprendé en vivo, comé con nosotros y participá del sorteo." },
];

const NUMEROS = [
  { n: "+2.500", t: "barberos formados por Aaron" },
  { n: "6", t: "países donde dio cursos presenciales" },
  { n: "Aaron + equipo", t: "otros profesores de la Academy en la clase" },
];

const INCLUYE = [
  { t: "Clase gratuita en vivo", d: "Aaron corta en vivo, en frente tuyo, técnicas que no enseña en redes, junto a otros profesores de la Academy." },
  { t: "Comida y brindes", d: "Hay comida para todos y regalos para quienes vengan a la clase." },
  { t: "Sorteo: 3 máquinas Viggo, tijeras y capa", d: "Solo para quienes se inscriban y vengan ese día. Si no venís, no participás." },
  { t: "Grupo exclusivo de WhatsApp", d: "Ahí avisamos la dirección exacta, el horario y todo lo del día del evento." },
];

export default function ClaseGratisPage() {
  return (
    <main className="tema-azul touch-pan-y overflow-x-clip bg-[#050B1F]">
      <Rastreo path="/clase-gratis" />

      {/* Portada: todo (título, datos, formulario y cuenta regresiva) entra en una sola pantalla, en celular y en computador */}
      <section className="relative flex min-h-[100svh] flex-col overflow-hidden">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/clase-gratis/portada.jpg"
          alt="Aaron, barbero educador, en la LNO Academy"
          width={1672}
          height={941}
          fetchPriority="high"
          className="absolute inset-x-0 top-0 h-[62svh] w-full object-cover object-[80%_top] lg:h-full lg:object-center"
        />
        <div aria-hidden="true" className="absolute inset-0 bg-[linear-gradient(to_bottom,rgba(5,11,31,0)_0%,rgba(5,11,31,0)_28%,rgba(5,11,31,.88)_56%,#050B1F_70%)] lg:bg-[linear-gradient(90deg,#050B1F_0%,rgba(5,11,31,.9)_30%,rgba(5,11,31,.35)_55%,rgba(5,11,31,0)_75%),linear-gradient(to_top,#050B1F_0%,rgba(5,11,31,0)_22%)]" />

        <div className="relative mx-auto flex w-full max-w-6xl flex-1 flex-col justify-end px-5 pb-5 pt-[22svh] sm:px-6 lg:justify-center lg:pb-10 lg:pt-10">
          <div className="max-w-xl">
            <p className="inline-flex w-fit items-center gap-2 rounded-full border border-accent/40 bg-accent/10 px-3 py-1 text-[11px] font-medium text-accent sm:text-xs">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-accent opacity-70" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-accent" />
              </span>
              100% gratis · solo inscribite
            </p>
            <h1 className="fuente-display mt-3 text-[clamp(1.9rem,min(8.2vw,6.4svh),3.9rem)] lg:mt-5">
              Aprendé cortes <span className="texto-luz">exclusivos.</span> En vivo, con Aaron.
            </h1>
            <p className="mt-3 hidden max-w-md text-base leading-relaxed text-white/75 lg:block [@media(min-width:1024px)_and_(max-height:820px)]:hidden">
              Clase presencial y gratuita en la LNO Academy, con comida para todos. Para quien recién empieza y para quien ya
              corta y quiere profesionalizarse.
            </p>

            <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[13px] font-medium sm:text-sm lg:mt-6">
              <span>📅 {EVENTO.fechaTexto}</span>
              <span>⏰ {EVENTO.horaTexto}</span>
              <a href={EVENTO.mapsUrl} target="_blank" rel="noreferrer" className="underline-offset-4 hover:underline">
                📍 {EVENTO.lugar}
              </a>
            </div>

            <div id="reservar" className="mt-4 max-w-md scroll-mt-6">
              <FormEvento id="hero" compacto />
              <p className="mt-2.5 text-[12px] font-medium leading-snug text-accent sm:text-[13px]">
                🎁 Sorteamos 3 máquinas Viggo, tijeras y capa. Solo para quienes se inscriban y vengan.
              </p>
            </div>
          </div>
        </div>

        {/* Franja de cuenta regresiva */}
        <div className="relative border-t border-accent/30 bg-[linear-gradient(90deg,#1b4fd6,#2f86ff)]">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-5 py-2.5 sm:px-6 sm:py-3.5">
            <p className="text-[11px] font-medium leading-tight sm:text-sm">
              La clase
              <br className="sm:hidden" /> empieza en:
            </p>
            <CuentaEvento fin={EVENTO.inicio} />
          </div>
        </div>
      </section>

      {/* Sorteo */}
      <section className="relative border-b border-white/10">
        <div className="mx-auto max-w-6xl px-6 py-20 sm:py-24">
          <Aparece>
            <p className="inline-flex rounded-full border border-accent/40 bg-accent/10 px-3.5 py-1.5 text-xs font-medium text-accent">
              Gratis para todos los que se inscriban
            </p>
            <h2 className="fuente-display mt-4 text-[clamp(1.9rem,5vw,3.2rem)]">
              Sorteamos <span className="texto-luz">3 máquinas Viggo, tijeras y capa.</span>
            </h2>
            <p className="mt-4 max-w-2xl text-base leading-relaxed text-muted sm:text-lg">
              Para participar tenés que hacer dos cosas: <strong className="text-ink">inscribirte</strong> y{" "}
              <strong className="text-ink">venir el día de la clase</strong>. El sorteo se hace en la sala, solo entre las personas
              presentes.
            </p>
          </Aparece>
          <div className="mt-10 grid gap-4 sm:grid-cols-3">
            {PREMIOS.map((x, n) => (
              <Aparece key={x.t} retraso={n * 80}>
                <div className="cristal h-full rounded-2xl p-6">
                  <p className="fuente-display text-[clamp(1.5rem,3vw,2.1rem)] text-accent">{x.t}</p>
                  <p className="mt-2 text-sm leading-snug text-muted">{x.d}</p>
                </div>
              </Aparece>
            ))}
          </div>
        </div>
      </section>

      {/* Primera vez */}
      <section className="relative border-b border-white/10 bg-white/[0.015]">
        <div className="mx-auto max-w-6xl px-6 py-20 sm:py-24">
          <Aparece>
            <h2 className="fuente-display max-w-3xl text-[clamp(1.8rem,4.5vw,2.8rem)]">
              Algo que <span className="texto-luz">nunca se hizo antes.</span> Y es la primera vez.
            </h2>
            <p className="mt-4 max-w-2xl text-base leading-relaxed text-muted sm:text-lg">
              Lo preparamos con mucho cariño, porque creemos que esta clase puede cambiarle la vida a quien venga. Va a haber
              clase gratuita en vivo, comida y el sorteo. No cuesta nada: solo tenés que inscribirte y entrar al grupo de WhatsApp.
            </p>
          </Aparece>
          <div className="mt-10 grid gap-4 sm:grid-cols-3">
            {PASOS.map((x, n) => (
              <Aparece key={x.t} retraso={n * 80}>
                <div className="cristal h-full rounded-2xl p-6">
                  <span className="mb-4 flex h-9 w-9 items-center justify-center rounded-xl border border-accent/30 bg-accent/10 text-sm font-semibold text-accent">
                    {n + 1}
                  </span>
                  <h3 className="text-lg font-medium tracking-tight">{x.t}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted">{x.d}</p>
                </div>
              </Aparece>
            ))}
          </div>
          <a href="#reservar" className="neon mt-10 inline-flex rounded-full px-8 py-3.5 text-sm font-semibold">
            Quiero inscribirme gratis
          </a>
        </div>
      </section>

      {/* Dónde es */}
      <section className="relative border-b border-white/10">
        <div className="mx-auto max-w-6xl px-6 py-20 sm:py-24">
          <Aparece>
            <h2 className="fuente-display text-[clamp(1.8rem,4.5vw,2.8rem)]">
              Dónde es. <span className="texto-luz">En la LNO Academy.</span>
            </h2>
            <p className="mt-3 max-w-xl text-muted">
              Una academia hecha para enseñar barbería. Ese día Aaron va a estar con otros profesores de la Academy.
            </p>
          </Aparece>

          <div className="mt-10 grid gap-5 lg:grid-cols-2">
            <Aparece>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={FOTOS.academiaFachada}
                alt="LNO Academy by Viggo: salón con sillas Viggo"
                width={958}
                height={1280}
                loading="lazy"
                className="h-72 w-full rounded-3xl border border-white/10 object-cover object-center shadow-[0_30px_80px_-30px_rgba(0,0,0,.8)] sm:h-96 lg:h-full lg:min-h-[26rem]"
              />
            </Aparece>
            <Aparece retraso={90}>
              <a
                href={EVENTO.mapsUrl}
                target="_blank"
                rel="noreferrer"
                aria-label="Abrir la ubicación de la LNO Academy en Google Maps"
                className="group relative block h-72 overflow-hidden rounded-3xl border border-white/10 shadow-[0_30px_80px_-30px_rgba(0,0,0,.8)] sm:h-96 lg:h-full lg:min-h-[26rem]"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/clase-gratis/mapa.jpg"
                  alt="Mapa con la ubicación de la LNO Academy"
                  width={790}
                  height={1070}
                  loading="lazy"
                  className="h-full w-full object-cover object-[50%_88%] transition duration-500 group-hover:scale-[1.03]"
                />
                <span className="neon absolute bottom-4 left-4 inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold">
                  📍 Cómo llegar
                </span>
              </a>
            </Aparece>
          </div>

          <div className="mt-5 grid gap-4 sm:grid-cols-3">
            {NUMEROS.map((x, n) => (
              <Aparece key={x.t} retraso={n * 80}>
                <div className="cristal h-full rounded-2xl p-6">
                  <p className="fuente-display text-[clamp(1.7rem,3.4vw,2.4rem)] text-accent">{x.n}</p>
                  <p className="mt-2 text-sm leading-snug text-muted">{x.t}</p>
                </div>
              </Aparece>
            ))}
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
              Es gratis: solo tenés que inscribirte. Buscamos juntar a {EVENTO.metaInscritos} personas ese día. Anotate y entrá al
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
