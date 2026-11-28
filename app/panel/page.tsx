import { Suspense } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { Dato, Titulo, Vacio } from "@/components/panel/ui";
import { EVENTO } from "@/lib/config";

type ResumenAcademia = { activos: number; facturacion_esperada: number; cobrado_periodo: number; pendiente_periodo: number; atrasados: number } | null;
type ResumenCurso = { activos: number; compras_7d: number } | null;
type ResumenEvento = { inscritos: number; entraron_whatsapp: number; no_entraron: number } | null;

const fmtGs = (n: number) => `Gs. ${Math.round(n).toLocaleString("es-PY")}`;

export default function PanelPage() {
  return (
    <Suspense fallback={<div className="h-96" />}>
      <Resumen />
    </Suspense>
  );
}

async function Resumen() {
  const supabase = await createClient();
  const [{ data: academia }, { data: curso }, { data: evento }] = await Promise.all([
    supabase.rpc("admin_academia_resumen") as unknown as Promise<{ data: ResumenAcademia }>,
    supabase.rpc("admin_resumen") as unknown as Promise<{ data: ResumenCurso }>,
    supabase.rpc("admin_evento", { p_evento: EVENTO.slug }) as unknown as Promise<{ data: ResumenEvento }>,
  ]);

  return (
    <>
      <Titulo titulo="La Academia" sub="Curso digital, academia presencial y eventos, en un solo lugar." />

      <div className="mb-10">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold tracking-tight text-panel-ink">Academia presencial</h2>
          <div className="flex gap-4">
            <Link href="/panel/academia" className="text-sm font-medium text-panel-accent underline-offset-4 hover:underline">
              Ver alumnos →
            </Link>
            <Link href="/panel/academia/financeiro" className="text-sm font-medium text-panel-accent underline-offset-4 hover:underline">
              Ver financiero →
            </Link>
          </div>
        </div>
        {academia ? (
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Dato valor={academia.activos} etiqueta="Alumnos activos" />
            <Dato valor={fmtGs(academia.facturacion_esperada)} etiqueta="Facturación esperada / mes" />
            <Dato valor={fmtGs(academia.cobrado_periodo)} etiqueta="Cobrado este mes" tono="ok" />
            <Dato valor={academia.atrasados} etiqueta="Cobros atrasados" tono={academia.atrasados > 0 ? "aviso" : "neutro"} />
          </div>
        ) : (
          <Vacio>
            Todavía no hay alumnos cargados. Corré supabase/academia-presencial.sql en Supabase si es la primera vez, y
            después anotá el primer alumno en Academia presencial.
          </Vacio>
        )}
      </div>

      <div className="mb-10">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-base font-semibold tracking-tight text-panel-ink">Curso digital</h2>
          <Link href="/panel/curso-digital" className="text-sm font-medium text-panel-accent underline-offset-4 hover:underline">
            Ver más →
          </Link>
        </div>
        {curso ? (
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Dato valor={curso.activos} etiqueta="Alumnos con acceso" />
            <Dato valor={curso.compras_7d} etiqueta="Compras en 7 días" />
          </div>
        ) : (
          <Vacio>No pudimos leer los números del curso digital.</Vacio>
        )}
      </div>

      <div>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-base font-semibold tracking-tight text-panel-ink">Clase gratis ({EVENTO.fechaTexto})</h2>
          <Link href="/panel/eventos" className="text-sm font-medium text-panel-accent underline-offset-4 hover:underline">
            Ver inscritos →
          </Link>
        </div>
        {evento ? (
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Dato valor={evento.inscritos} etiqueta="Inscritos" nota={`Meta: ${EVENTO.metaInscritos}`} />
            <Dato valor={evento.entraron_whatsapp} etiqueta="Entraron al grupo" tono="ok" />
            <Dato valor={evento.no_entraron} etiqueta="Faltan entrar al grupo" tono={evento.no_entraron > 0 ? "aviso" : "neutro"} />
          </div>
        ) : (
          <Vacio>
            Todavía no hay inscripciones (o falta correr supabase/inscripciones-evento.sql en Supabase).
          </Vacio>
        )}
      </div>
    </>
  );
}
