import { Suspense } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { fmtUsd } from "@/lib/admin";
import { cargarFinanzas } from "@/lib/finanzas-server";
import { Dato, Seccion, Tabla, Titulo, Vacio } from "@/components/panel/ui";
import type { ResumenAdmin } from "@/lib/admin";

export const metadata = { title: "Curso digital" };

export default function CursoDigitalPage() {
  return (
    <Suspense fallback={<div className="h-96" />}>
      <Contenido />
    </Suspense>
  );
}

async function Contenido() {
  const supabase = await createClient();
  const [{ data: r }, fin] = await Promise.all([supabase.rpc("admin_resumen"), cargarFinanzas(supabase, null)]);
  const res = (r ?? null) as ResumenAdmin | null;

  return (
    <>
      <Titulo
        titulo="Curso digital"
        sub="Lo mismo que ya está en el admin del curso, resumido acá. Para el detalle completo (contenido, email marketing, alumnos uno por uno), usá el admin completo."
        derecha={
          <Link href="/admin" className="inline-flex items-center justify-center rounded-full bg-panel-ink px-4 py-2 text-sm font-medium text-white transition hover:opacity-85">
            Abrir admin completo →
          </Link>
        }
      />

      {!res ? (
        <Vacio>No pudimos leer los números. Si recién activaste esta cuenta, confirmá que está en public.admins.</Vacio>
      ) : (
        <>
          <div className="mb-10 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Dato valor={res.activos} etiqueta="Alumnos con acceso" nota={`${res.activos_anual} de 1 año · ${res.activos_vitalicio} vitalicio`} />
            <Dato valor={res.viendo_7d} etiqueta="Viendo esta semana" nota={`${res.viendo_24h} en 24 h`} />
            <Dato valor={res.compras_7d} etiqueta="Compras en 7 días" nota={`${res.compras} en total`} />
            <Dato valor={fmtUsd(fin.f.neto)} etiqueta="Facturación real" nota={`Bruto ${fmtUsd(fin.f.bruto)}${fin.f.estimadas ? " · estimado" : ""}`} />
          </div>

          <Seccion titulo="Clases más vistas">
            {res.top_clases.length === 0 ? (
              <Vacio>Sin datos todavía.</Vacio>
            ) : (
              <Tabla cabeceras={["Clase", "Alumnos", "Aperturas"]}>
                {res.top_clases.map((c) => (
                  <tr key={c.title}>
                    <td className="px-4 py-3 font-medium">{c.title}</td>
                    <td className="px-4 py-3 tabular-nums text-panel-muted">{c.alumnos}</td>
                    <td className="px-4 py-3 tabular-nums text-panel-muted">{c.vistas}</td>
                  </tr>
                ))}
              </Tabla>
            )}
          </Seccion>
        </>
      )}
    </>
  );
}
