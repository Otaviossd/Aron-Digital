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
    <main className="tema-azul min-h-[100svh] overflow-x-clip bg-[#050B1F] px-5 pb-16 pt-10 text-white sm:px-6">
      <Rastreo path="/academia" />
      <header className="mx-auto mb-8 max-w-3xl">
        <p className="inline-flex items-center gap-2 rounded-full border border-accent/40 bg-accent/10 px-3 py-1 text-xs font-medium text-accent">La Nueva Ola Academy · Ciudad del Este</p>
        <h1 className="fuente-display mt-4 text-[clamp(2.2rem,8vw,4rem)]">
          Elegí tu <span className="texto-luz">turma.</span>
        </h1>
        <p className="mt-3 max-w-xl text-base leading-relaxed text-white/70">
          Clases presenciales con Aaron Dalla Rosa y su equipo. Elegí tu nivel, tu día y tu horario, y asegurá tu lugar en pocos pasos.
        </p>
      </header>
      <InscripcionAcademia />
    </main>
  );
}
