import type { Metadata } from "next";
import Rastreo from "@/components/Rastreo";
import InscripcionAcademia from "@/components/InscripcionAcademia";
import { BRAND } from "@/lib/config";

export const metadata: Metadata = {
  title: `Academia presencial de barbería · Inscripción | ${BRAND}`,
  description: "Clases presenciales de barbería con Aaron Dalla Rosa en Ciudad del Este. Elegí tu nivel y horario e inscribite en 3 minutos.",
  robots: { index: false },
};

export default function AcademiaPage() {
  return (
    <main className="min-h-[100svh] bg-white">
      <Rastreo path="/academia" />
      <InscripcionAcademia />
    </main>
  );
}
