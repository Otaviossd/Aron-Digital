import type { Metadata } from "next";
import Rastreo from "@/components/Rastreo";
import { BRAND, EVENTO, PRECOS } from "@/lib/config";
import { FOTOS } from "@/lib/fotos";

export const metadata: Metadata = {
  title: `Aaron Dalla Rosa | ${BRAND}`,
  description: "Clase presencial gratis en la LNO Academy y curso online de barbería por US$1.",
};

// Link de la bio de Instagram: dos caminos, la clase gratis presencial y el curso online.
// utm_source=bio deja marcado en el admin cuánta gente llega desde acá.
const LINKS = [
  {
    href: "/clase-gratis?utm_source=bio",
    pildora: "Gratis · cupos limitados",
    titulo: "Clase presencial gratis",
    detalle: `${EVENTO.fechaTexto} · ${EVENTO.hora}`,
    extra: "LNO Academy · sorteo de 3 máquinas Viggo",
    destacado: true,
  },
  {
    href: "/ventas?utm_source=bio",
    pildora: `US$${PRECOS.trial.valor}`,
    titulo: "Curso online de barbería",
    detalle: "Plataforma completa, desde el celular",
    extra: "Módulo 1 completo y clases del Corte 01",
    destacado: false,
  },
];

export default function BioPage() {
  return (
    <main className="tema-azul relative flex min-h-[100svh] flex-col items-center overflow-hidden bg-[#050B1F] px-5 pb-10 pt-12 text-white">
      <Rastreo path="/bio" />
      <div aria-hidden className="pointer-events-none absolute -top-40 left-1/2 h-[28rem] w-[28rem] -translate-x-1/2 rounded-full bg-accent/25 blur-[110px]" />

      <div className="relative flex w-full max-w-sm flex-1 flex-col">
        <header className="flex flex-col items-center text-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={FOTOS.retrato}
            alt="Aaron Dalla Rosa"
            className="h-28 w-28 rounded-full object-cover object-[50%_18%] ring-2 ring-accent/70 ring-offset-4 ring-offset-[#050B1F]"
          />
          <h1 className="mt-5 text-2xl font-semibold tracking-tight">Aaron Dalla Rosa</h1>
          <p className="mt-1.5 text-sm text-white/65">Barbero · más de 2.500 alumnos formados</p>
          <p className="text-sm text-white/45">{BRAND}</p>
        </header>

        <nav className="mt-9 flex flex-col gap-3.5" aria-label="Enlaces">
          {LINKS.map((l) => (
            <a
              key={l.href}
              href={l.href}
              className={
                l.destacado
                  ? "neon group block rounded-3xl bg-accent p-5 text-[#04101f]"
                  : "group block rounded-3xl border border-white/15 bg-white/[0.04] p-5 transition hover:bg-white/[0.08]"
              }
            >
              <span
                className={`inline-block rounded-full px-2.5 py-1 text-xs font-medium ${
                  l.destacado ? "bg-[#04101f]/12 text-[#04101f]" : "bg-accent/15 text-accent"
                }`}
              >
                {l.pildora}
              </span>
              <span className="mt-3 flex items-start justify-between gap-3">
                <span className="text-xl font-semibold leading-snug tracking-tight">{l.titulo}</span>
                <span aria-hidden className="mt-0.5 text-xl transition group-hover:translate-x-0.5">
                  →
                </span>
              </span>
              <span className={`mt-1.5 block text-sm ${l.destacado ? "text-[#04101f]/80" : "text-white/70"}`}>{l.detalle}</span>
              <span className={`mt-0.5 block text-sm ${l.destacado ? "text-[#04101f]/65" : "text-white/50"}`}>{l.extra}</span>
            </a>
          ))}
        </nav>

        <p className="mt-auto pt-10 text-center text-xs text-white/35">LNO Academy · Ciudad del Este, Paraguay</p>
      </div>
    </main>
  );
}
