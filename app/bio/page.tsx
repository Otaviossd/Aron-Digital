import type { Metadata } from "next";
import Rastreo from "@/components/Rastreo";
import { BRAND, WHATSAPP_GRUPO_URL } from "@/lib/config";
import { FOTOS } from "@/lib/fotos";

export const metadata: Metadata = {
  title: `Aaron Dalla Rosa | ${BRAND}`,
  description: "Academia presencial de barbería en Ciudad del Este (turmas 2027), curso online y comunidad gratuita.",
};

// Link de la bio de Instagram. utm_source=bio marca en el admin cuánta gente llega desde acá.
// El primer banner (academia presencial) es el principal: más grande y con botón destacado.
const SECUNDARIOS = [
  {
    href: "/ventas-completa?utm_source=bio",
    etiqueta: "Curso online",
    titulo: "Aprendé desde tu casa",
    boton: "Ver los planes",
    foto: FOTOS.clase,
    pos: "object-[50%_58%]",
  },
  {
    href: WHATSAPP_GRUPO_URL,
    etiqueta: "Comunidad gratuita",
    titulo: "Grupo de WhatsApp",
    boton: "Unirme",
    foto: FOTOS.auditorio,
    pos: "object-center",
  },
];

const Flecha = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className="h-3.5 w-3.5" aria-hidden>
    <path d="M5 12h14M13 6l6 6-6 6" />
  </svg>
);

export default function BioPage() {
  return (
    <main className="relative flex min-h-[100svh] flex-col items-center overflow-hidden bg-[#050A18] px-5 pb-10 pt-12 font-sans text-white">
      <Rastreo path="/bio" />
      <div aria-hidden className="pointer-events-none absolute -top-40 left-1/2 h-96 w-[36rem] -translate-x-1/2 rounded-full bg-[#2F6BFF]/25 blur-[120px]" />

      <div className="relative flex w-full max-w-md flex-1 flex-col">
        <header className="flex flex-col items-center text-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={FOTOS.retrato}
            alt="Aaron Dalla Rosa"
            className="h-24 w-24 rounded-full object-cover object-[50%_18%] ring-1 ring-white/15 ring-offset-[5px] ring-offset-[#050A18] shadow-[0_0_0_6px_rgba(47,107,255,0.18)]"
          />
          <h1 className="mt-5 text-[17px] font-semibold tracking-tight">Aaron Dalla Rosa</h1>
          <p className="mt-0.5 text-[13px] text-white/50">Barbero y educador · {BRAND}</p>
        </header>

        <nav className="mt-9 flex flex-col gap-3" aria-label="Enlaces">
          {/* Principal: academia presencial 2027 */}
          <a
            href="/academia?utm_source=bio"
            className="group relative block overflow-hidden rounded-[22px] bg-gradient-to-br from-[#1E4FD0] via-[#163C9E] to-[#0C2160] p-5 shadow-[0_20px_50px_-20px_rgba(47,107,255,0.7)] ring-1 ring-white/10 transition active:scale-[0.99]"
          >
            <div aria-hidden className="pointer-events-none absolute -left-16 -top-20 h-56 w-56 rounded-full bg-[#6FA0FF]/30 blur-3xl" />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={FOTOS.retratoRecorte} alt="" aria-hidden className="pointer-events-none absolute -bottom-1 -right-10 h-[104%] w-auto object-contain object-bottom [mask-image:linear-gradient(to_right,transparent,black_30%)]" />
            <div className="relative max-w-[60%]">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/12 px-2.5 py-1 text-[11px] font-medium text-white/90 ring-1 ring-white/15">
                <span className="h-1.5 w-1.5 rounded-full bg-[#7CF5A8]" /> Inscripciones abiertas
              </span>
              <p className="mt-3 text-[22px] font-semibold leading-[1.15] tracking-tight">Asegurá tu turma 2027</p>
              <p className="mt-1.5 text-[13px] leading-snug text-white/70">Academia presencial. Clases desde el 11 de enero.</p>
              <span className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-[13px] font-semibold text-[#123A9E] shadow-[0_6px_16px_-6px_rgba(0,0,0,0.5)]">
                Inscribirme <Flecha />
              </span>
            </div>
          </a>

          {SECUNDARIOS.map((b) => (
            <a
              key={b.href}
              href={b.href}
              className="group relative flex h-[104px] items-center overflow-hidden rounded-[20px] bg-[#0B1430] ring-1 ring-white/[0.08] transition active:scale-[0.99]"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={b.foto}
                alt=""
                aria-hidden
                className={`pointer-events-none absolute right-0 top-0 h-full w-[50%] object-cover ${b.pos} opacity-80 [mask-image:linear-gradient(to_right,transparent,black_60%)]`}
              />
              <div className="relative pl-5">
                <span className="text-[11px] font-medium text-[#8FB2FF]">{b.etiqueta}</span>
                <p className="mt-0.5 text-[17px] font-semibold tracking-tight">{b.titulo}</p>
                <span className="mt-2 inline-flex items-center gap-1 text-[12px] font-medium text-white/70 transition group-hover:text-white">
                  {b.boton} <Flecha />
                </span>
              </div>
            </a>
          ))}
        </nav>

        <p className="mt-auto pt-12 text-center text-xs text-white/30">Ciudad del Este, Paraguay</p>
      </div>
    </main>
  );
}
