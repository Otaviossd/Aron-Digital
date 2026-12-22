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
    <main className="tema-azul font-sans min-h-[100svh] overflow-x-clip bg-[#050B1F] px-5 pb-10 pt-6 text-white sm:px-6">
      <Rastreo path="/academia" />
      <InscripcionAcademia />
    </main>
  );
}
