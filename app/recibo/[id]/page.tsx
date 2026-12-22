import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { reciboDe } from "@/lib/recibo";

// Página del recibo: el link que se manda por WhatsApp. La vista previa (og:image) es la imagen del recibo.
export async function generateMetadata(props: PageProps<"/recibo/[id]">): Promise<Metadata> {
  const { id } = await props.params;
  const img = `https://www.lanuevaolaacademy.com/api/recibo/${id}`;
  return {
    title: "Recibo · La Nueva Ola Academy",
    description: "Recibo de pago de tu inscripción a la academia presencial.",
    robots: { index: false },
    openGraph: { title: "Recibo de pago · La Nueva Ola Academy", description: "Inscripción confirmada", images: [{ url: img, width: 1200, height: 630 }] },
  };
}

export default function ReciboPage(props: PageProps<"/recibo/[id]">) {
  return (
    <main className="flex min-h-[100svh] items-center justify-center bg-[#EEF3FC] px-4 py-10">
      <style>{`html,body{background:#EEF3FC!important}`}</style>
      <Suspense fallback={<div className="h-64 w-full max-w-3xl animate-pulse rounded-3xl bg-white" />}>
        <Contenido params={props.params} />
      </Suspense>
    </main>
  );
}

async function Contenido({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const r = await reciboDe(id);
  if (!r) notFound();
  const src = `/api/recibo/${id}`;
  return (
    <div className="w-full max-w-3xl text-center">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt={`Recibo ${r.numero}`} className="w-full rounded-2xl shadow-[0_20px_50px_-20px_rgba(13,43,107,0.4)]" />
      <a href={src} download={`Recibo-${r.numero}.png`} className="mt-6 inline-flex rounded-xl bg-gradient-to-r from-[#3D7BF0] to-[#1A45B5] px-6 py-3.5 text-base font-medium text-white">
        Descargar recibo
      </a>
      <p className="mt-4 text-sm text-[#56627A]">La Nueva Ola Academy · Ciudad del Este</p>
    </div>
  );
}
