import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { Dato, Pildora, Seccion, Tabla, Titulo, Vacio } from "@/components/panel/ui";
import { EVENTO } from "@/lib/config";

export const metadata = { title: "Eventos" };

type Inscrito = { name: string; email: string; phone: string; created_at: string; whatsapp_click_at: string | null };
type Pendiente = { name: string; email: string; phone: string; created_at: string };
type PorDia = { dia: string; inscritos: number };
type ResumenEvento = {
  inscritos: number;
  entraron_whatsapp: number;
  no_entraron: number;
  ultimos: Inscrito[];
  pendientes_grupo: Pendiente[];
  por_dia: PorDia[];
} | null;

function fmtFecha(iso: string) {
  return new Date(iso).toLocaleString("es-PY", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
}
function fmtDia(d: string) {
  return new Date(`${d}T00:00:00`).toLocaleDateString("es-PY", { day: "2-digit", month: "2-digit" });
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
          <Seccion titulo="Embudo" sub="De la página de captura hasta entrar al grupo de WhatsApp.">
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <Dato valor={res.inscritos} etiqueta="Se inscribieron" nota={`Meta: ${EVENTO.metaInscritos} personas`} />
              <Dato
                valor={res.entraron_whatsapp}
                etiqueta="Entraron al grupo"
                tono="ok"
                nota={res.inscritos > 0 ? `${Math.round((res.entraron_whatsapp / res.inscritos) * 100)}% de los inscritos` : undefined}
              />
              <Dato
                valor={res.no_entraron}
                etiqueta="Se inscribieron pero no entraron"
                tono={res.no_entraron > 0 ? "aviso" : "neutro"}
                nota={res.inscritos > 0 ? `${Math.round((res.no_entraron / res.inscritos) * 100)}% de los inscritos` : undefined}
              />
              <Dato
                valor={`${Math.min(100, Math.round((res.inscritos / EVENTO.metaInscritos) * 100))}%`}
                etiqueta="De la meta de inscritos"
                nota={`${res.inscritos} de ${EVENTO.metaInscritos}`}
              />
            </div>
          </Seccion>

          {res.por_dia.length > 0 && (
            <Seccion titulo="Inscripciones por día">
              <Tabla cabeceras={["Día", "Inscritos ese día"]}>
                {res.por_dia.map((d) => (
                  <tr key={d.dia}>
                    <td className="px-4 py-3 font-medium">{fmtDia(d.dia)}</td>
                    <td className="px-4 py-3 tabular-nums text-panel-muted">{d.inscritos}</td>
                  </tr>
                ))}
              </Tabla>
            </Seccion>
          )}

          <Seccion
            titulo="Pendientes de entrar al grupo"
            sub="Se inscribieron pero todavía no clickearon para entrar al WhatsApp — para llamarlos o mandarles mensaje."
          >
            {res.pendientes_grupo.length === 0 ? (
              <Vacio>Nadie pendiente: todos los inscritos ya entraron al grupo.</Vacio>
            ) : (
              <Tabla cabeceras={["Nombre", "Email", "WhatsApp", "Se anotó"]}>
                {res.pendientes_grupo.map((i) => (
                  <tr key={i.email}>
                    <td className="px-4 py-3 font-medium">{i.name}</td>
                    <td className="px-4 py-3 text-panel-muted">{i.email}</td>
                    <td className="px-4 py-3 text-panel-muted">{i.phone}</td>
                    <td className="px-4 py-3 text-panel-muted">{fmtFecha(i.created_at)}</td>
                  </tr>
                ))}
              </Tabla>
            )}
          </Seccion>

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
