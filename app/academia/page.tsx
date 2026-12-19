import type { Metadata } from "next";
import Rastreo from "@/components/Rastreo";
import InscripcionAcademia from "@/components/InscripcionAcademia";
import { BRAND } from "@/lib/config";

export const metadata: Metadata = {
  title: `Inscripción · Academia presencial | ${BRAND}`,
  description: "Elegí tu turma en la LNO Academy: iniciante, avanzado o The Barber Legacy. Inscribite y pagá por alias.",
  robots: { index: false },
};

export default function AcademiaPage() {
  return (
    <main className="tema-azul font-sans min-h-[100svh] overflow-x-clip bg-[#050B1F] px-5 pb-16 pt-10 text-white sm:px-6">
      <Rastreo path="/academia" />
      <header className="mx-auto mb-8 max-w-2xl">
        <p className="inline-flex items-center gap-2 rounded-full border border-accent/40 bg-accent/10 px-3 py-1 text-xs font-medium text-accent">La Nueva Ola Academy · Ciudad del Este</p>
        <h1 className="mt-4 text-[clamp(2rem,8vw,3rem)] font-bold leading-[1.05] tracking-tight">Inscribite en 6 pasos fáciles</h1>
        <p className="mt-3 max-w-xl text-base leading-relaxed text-white/70">
          Clases presenciales con Aaron Dalla Rosa. Seguí los pasos en orden, de arriba hacia abajo. Te lleva 3 minutos.
        </p>
      </header>
      <InscripcionAcademia />
    </main>
  );
}
