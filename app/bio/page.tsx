import type { Metadata } from "next";
import Rastreo from "@/components/Rastreo";
import { BRAND } from "@/lib/config";
import { FOTOS } from "@/lib/fotos";

export const metadata: Metadata = {
  title: `Aaron Dalla Rosa | ${BRAND}`,
  description: "Clase presencial gratis en la LNO Academy y curso online de barbería por US$1.",
};

// Link de la bio de Instagram. utm_source=bio deja marcado en el admin cuánta gente llega desde acá.
const LINKS = [
  { href: "/clase-gratis?utm_source=bio", titulo: "Clase presencial gratis", principal: true },
  { href: "/ventas?utm_source=bio", titulo: "Curso online por US$1", principal: false },
];

export default function BioPage() {
  return (
    <main className="flex min-h-[100svh] flex-col items-center bg-white px-5 pb-10 pt-14 text-[#0b1220]">
      <Rastreo path="/bio" />
      <div className="flex w-full max-w-sm flex-1 flex-col">
        <header className="flex flex-col items-center text-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={FOTOS.retrato} alt="Aaron Dalla Rosa" className="h-28 w-28 rounded-full object-cover object-[50%_18%]" />
          <h1 className="mt-5 text-2xl font-semibold tracking-tight">Aaron Dalla Rosa</h1>
          <p className="mt-1 text-sm text-[#0b1220]/55">Barbero · {BRAND}</p>
        </header>

        <nav className="mt-10 flex flex-col gap-3" aria-label="Enlaces">
          {LINKS.map((l) => (
            <a
              key={l.href}
              href={l.href}
              className={`block rounded-full px-6 py-4 text-center text-base font-medium transition active:scale-[0.98] ${
                l.principal ? "bg-[#0b1220] text-white hover:bg-[#1b2538]" : "border border-[#0b1220]/20 text-[#0b1220] hover:bg-[#0b1220]/5"
              }`}
            >
              {l.titulo}
            </a>
          ))}
        </nav>

        <p className="mt-auto pt-12 text-center text-xs text-[#0b1220]/35">Ciudad del Este, Paraguay</p>
      </div>
    </main>
  );
}
