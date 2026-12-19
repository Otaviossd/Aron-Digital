import { Suspense } from "react";
import { redirect } from "next/navigation";
import Sorteo, { type Participante } from "@/components/panel/Sorteo";
import { AvisoSql, Tarjeta } from "@/components/panel/ui";
import { EVENTO } from "@/lib/config";
import { cargarExcluidos, enLista } from "@/lib/excluidos";
import { sesionPanel } from "@/lib/panel";

export const metadata = { title: "Sorteo" };

export default function SorteoPage() {
  return (
    <Suspense fallback={<div className="h-96" />}>
      <Contenido />
    </Suspense>
  );
}

async function Contenido() {
  const s = await sesionPanel();
  if (!s) redirect("/equipo");
  const { supabase } = s;
  const excluidos = await cargarExcluidos(supabase);

  // "grupo" existe solo si se corrió supabase/grupos-clase.sql; si falta, todos cuentan como grupo 2.
  const base = (cols: string) => supabase.from("inscripciones_evento").select(cols).eq("evento", EVENTO.slug).not("email", "in", enLista(excluidos)).order("created_at").limit(5000);
  let { data, error } = await base("id, name, grupo");
  if (error) {
    const r = await base("id, name");
    data = r.data;
    error = r.error;
  }
  if (error) {
    return (
      <Tarjeta className="p-6">
        <AvisoSql />
      </Tarjeta>
    );
  }
  const participantes: Participante[] = ((data ?? []) as unknown as { id: string; name: string; grupo?: number | null }[])
    .filter((r) => r.name?.trim())
    .map((r) => ({ id: r.id, nombre: r.name, grupo: r.grupo === 1 ? 1 : r.grupo === 3 ? 3 : 2 }));

  return <Sorteo participantes={participantes} />;
}
