import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { Dato, Pildora, Seccion, Tabla, Titulo, Vacio } from "@/components/panel/ui";
import { EVENTO } from "@/lib/config";

export const metadata = { title: "Eventos" };

type Inscrito = { name: string; email: string; phone: string; created_at: string; whatsapp_click_at: string | null };
type ResumenEvento = { inscritos: number; entraron_whatsapp: number; ultimos: Inscrito[] } | null;

function fmtFecha(iso: string) {
  return new Date(iso).toLocaleString("es-PY", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
}

export default function EventosPage() {
  return (
    <Suspense fallback={<div className="h-96" />}>
      <Contenido />
    </Suspense>
  );
}

async function Contenido() {
  const supabase = await createClient();
  const { data } = await supabase.rpc("admin_evento", { p_evento: EVENTO.slug });
  const res = (data ?? null) as ResumenEvento;

  return (
    <>
      <Titulo titulo="Eventos" sub={`Clase gratis presencial del ${EVENTO.fechaTexto}, en ${EVENTO.lugar}.`} />

      {!res ? (
        <Vacio>
          Todavía no hay inscripciones, o falta correr supabase/inscripciones-evento.sql en el SQL Editor de Supabase.
        </Vacio>
      ) : (
        <>
          <div className="mb-10 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Dato valor={res.inscritos} etiqueta="Inscritos" nota={`Meta: ${EVENTO.metaInscritos} personas`} />
            <Dato valor={res.entraron_whatsapp} etiqueta="Entraron al grupo de WhatsApp" />
          </div>

          <Seccion titulo="Últimos inscritos" sub="Los 20 más recientes.">
            {res.ultimos.length === 0 ? (
              <Vacio>Todavía no hay nadie anotado.</Vacio>
            ) : (
              <Tabla cabeceras={["Nombre", "Email", "WhatsApp", "Se anotó", "Grupo"]}>
                {res.ultimos.map((i) => (
                  <tr key={i.email}>
                    <td className="px-4 py-3 font-medium">{i.name}</td>
                    <td className="px-4 py-3 text-panel-muted">{i.email}</td>
                    <td className="px-4 py-3 text-panel-muted">{i.phone}</td>
                    <td className="px-4 py-3 text-panel-muted">{fmtFecha(i.created_at)}</td>
                    <td className="px-4 py-3">
                      {i.whatsapp_click_at ? <Pildora tono="ok">Entró</Pildora> : <Pildora tono="neutro">Todavía no</Pildora>}
                    </td>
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
