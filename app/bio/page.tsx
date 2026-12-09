import type { Metadata } from "next";
import { Anton } from "next/font/google";
import Rastreo from "@/components/Rastreo";
import { BRAND, WHATSAPP_GRUPO_URL } from "@/lib/config";
import { FOTOS } from "@/lib/fotos";

const titulos = Anton({ weight: "400", subsets: ["latin"], display: "swap" });

export const metadata: Metadata = {
  title: `Aaron Dalla Rosa | ${BRAND}`,
  description: "Clase presencial gratis en la LNO Academy, curso online de barbería y comunidad gratuita.",
};

// Link de la bio de Instagram, en formato de banners. utm_source=bio marca en el admin cuánta gente llega desde acá.
// Cada banner puede tener un fondo propio en /public/bio/ (fondo-clase.jpg, fondo-curso.jpg, fondo-grupo.jpg);
// si el archivo no existe se ve el degradé azul.
const BANNERS = [
  {
    href: "/clase-gratis?utm_source=bio",
    fondo: "/bio/fondo-clase.jpg",
    etiqueta: "Clase presencial",
    titulo: "Gratis",
    boton: "Domingo 20/12 · 09:00",
    foto: { src: FOTOS.retratoRecorte, clase: "bottom-0 right-2 h-[104%] object-contain object-bottom" },
  },
  {
    href: "/ventas-completa?utm_source=bio",
    fondo: "/bio/fondo-curso.jpg",
    etiqueta: "Curso online de barbería",
    titulo: "Curso online",
    boton: "Ver los planes",
    foto: { src: FOTOS.clase, clase: "right-0 top-0 h-full w-[52%] object-cover object-[50%_58%] [mask-image:linear-gradient(to_right,transparent,black_45%)]" },
  },
  {
    href: WHATSAPP_GRUPO_URL,
    fondo: "/bio/fondo-grupo.jpg",
    etiqueta: "Comunidad gratuita",
    titulo: "Unite",
    boton: "Grupo de WhatsApp",
    foto: { src: FOTOS.auditorio, clase: "right-0 top-0 h-full w-[48%] object-cover object-center opacity-70 [mask-image:linear-gradient(to_right,transparent,black_55%)]" },
  },
];

export default function BioPage() {
  return (
    <main className="relative flex min-h-[100svh] flex-col items-center overflow-hidden bg-black px-5 pb-10 pt-12 text-white">
      <Rastreo path="/bio" />
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-80 bg-[radial-gradient(ellipse_at_top,rgba(40,120,255,0.35),transparent_70%)]" />

      <div className="relative flex w-full max-w-md flex-1 flex-col">
        <header className="flex flex-col items-center text-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={FOTOS.retrato}
            alt="Aaron Dalla Rosa"
            className="h-28 w-28 rounded-full object-cover object-[50%_18%] ring-2 ring-[#3da9ff] ring-offset-4 ring-offset-black shadow-[0_0_40px_rgba(61,169,255,0.45)]"
          />
          <h1 className="mt-5 text-lg font-semibold tracking-wide">Aaron Dalla Rosa</h1>
          <p className="mt-0.5 text-sm text-white/55">Barbero · {BRAND}</p>
        </header>

        <nav className="mt-9 flex flex-col gap-3.5" aria-label="Enlaces">
          {BANNERS.map((b) => (
            <a
              key={b.href}
              href={b.href}
              style={{ backgroundImage: `url(${b.fondo}), linear-gradient(110deg, #0b3fbf 0%, #0a1f5c 55%, #050b1f 100%)` }}
              className="group relative block h-32 overflow-hidden rounded-2xl border border-[#3da9ff]/35 bg-cover bg-center shadow-[0_10px_40px_-12px_rgba(40,120,255,0.6)] transition active:scale-[0.985]"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={b.foto.src} alt="" aria-hidden className={`pointer-events-none absolute ${b.foto.clase}`} />
              <div className="relative flex h-full flex-col justify-center pl-5">
                <span className="text-[11px] font-medium tracking-wide text-white/80">{b.etiqueta}</span>
                <span className={`${titulos.className} mt-0.5 text-[2.35rem] uppercase leading-none tracking-wide`}>{b.titulo}</span>
                <span className="mt-2.5 w-fit rounded-full bg-white px-3 py-1 text-[11px] font-semibold text-[#0a1f5c] shadow-md">{b.boton}</span>
              </div>
            </a>
          ))}
        </nav>

        <p className="mt-auto pt-12 text-center text-xs text-white/35">Ciudad del Este, Paraguay</p>
      </div>
    </main>
  );
}
