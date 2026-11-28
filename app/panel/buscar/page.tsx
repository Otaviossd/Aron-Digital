import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import Icono, { IconoWhatsapp } from "@/components/panel/Icono";
import { CampoBuscar, Encabezado, Estado, TablaPanel, Tarjeta, Vacio, claseAccion, clasePrimario, td } from "@/components/panel/ui";
import { nombrePlan } from "@/lib/admin";
import { EVENTO } from "@/lib/config";
import { fmtFecha, fmtFechaHora, leerParams, limpiarBusqueda, sesionPanel, waLink } from "@/lib/panel";

export const metadata = { title: "Buscar" };

// Una sola búsqueda para encontrar a una persona en todo el ecosistema: alumno presencial,
// inscrito de la clase gratis o comprador del curso online.
export default function BuscarPage(props: PageProps<"/panel/buscar">) {
  return (
    <Suspense fallback={<div className="h-96" />}>
      <Contenido searchParams={props.searchParams} />
    </Suspense>
  );
}

type AlumnoR = { id: string; name: string; phone: string | null; email: string | null; activo: boolean };
type InscritoR = { id: string; name: string; email: string; phone: string; created_at: string; whatsapp_click_at: string | null };
type CompraR = { email: string; plan: string; purchased_at: string; refunded_at: string | null };

async function Contenido({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = leerParams(await searchParams);
  const s = await sesionPanel();
  if (!s) redirect("/equipo");
  const q = limpiarBusqueda(sp.q);

  let alumnos: AlumnoR[] = [];
  let inscritos: InscritoR[] = [];
  let compras: CompraR[] = [];
  if (q.length >= 2) {
    const [a, i, c] = await Promise.all([
      s.supabase.from("academia_alumnos").select("id, name, phone, email, activo").or(`name.ilike.%${q}%,phone.ilike.%${q}%,email.ilike.%${q}%`).order("name").limit(30),
      s.supabase.from("inscripciones_evento").select("id, name, email, phone, created_at, whatsapp_click_at").eq("evento", EVENTO.slug).or(`name.ilike.%${q}%,phone.ilike.%${q}%,email.ilike.%${q}%`).limit(30),
      s.supabase.from("subscriptions").select("email, plan, purchased_at, refunded_at").ilike("email", `%${q}%`).order("purchased_at", { ascending: false }).limit(30),
    ]);
    alumnos = (a.data ?? []) as AlumnoR[];
    inscritos = (i.data ?? []) as InscritoR[];
    compras = (c.data ?? []) as CompraR[];
  }
  const total = alumnos.length + inscritos.length + compras.length;

  return (
    <Tarjeta>
      <Encabezado icono="buscar" titulo="Buscar persona" sub="Alumnos presenciales, inscritos de la clase gratis y compradores del curso online" />
      <form className="flex flex-wrap gap-2 border-b border-panel-line px-5 py-5 sm:px-6">
        <div className="min-w-[16rem] flex-1">
          <CampoBuscar valor={sp.q} placeholder="Nombre, WhatsApp o email" />
        </div>
        <button className={clasePrimario}>
          <Icono n="buscar" className="h-4 w-4" /> Buscar
        </button>
      </form>

      {q.length < 2 ? (
        <div className="p-6">
          <Vacio icono="buscar">Escribí al menos 2 letras. Tip: ⌘K (o Ctrl+K) abre la búsqueda desde cualquier pantalla.</Vacio>
        </div>
      ) : total === 0 ? (
        <div className="p-6">
          <Vacio icono="buscar">No encontramos a nadie con “{q}”.</Vacio>
        </div>
      ) : (
        <>
          {alumnos.length > 0 && (
            <TablaPanel titulo="Academia presencial" cuenta={alumnos.length} cabeceras={["Alumno", "WhatsApp", "Email", "Estado", { t: "", derecha: true }]}>
              {alumnos.map((a) => (
                <tr key={a.id}>
                  <td className={`${td} font-semibold`}>{a.name}</td>
                  <td className={`${td} text-panel-muted`}>{a.phone ?? "—"}</td>
                  <td className={`${td} text-panel-muted`}>{a.email ?? "—"}</td>
                  <td className={td}>{a.activo ? <Estado tono="ok">Activo</Estado> : <Estado>Inactivo</Estado>}</td>
                  <td className={`${td} text-right`}>
                    <Link href={`/panel/academia?estado=todos&editar=${a.id}`} className={claseAccion}>
                      <Icono n="editar" className="h-3.5 w-3.5" /> Abrir
                    </Link>
                  </td>
                </tr>
              ))}
            </TablaPanel>
          )}
          {inscritos.length > 0 && (
            <TablaPanel titulo="Clase gratis" cuenta={inscritos.length} cabeceras={["Nombre", "WhatsApp", "Email", "Se inscribió", "Grupo", { t: "", derecha: true }]}>
              {inscritos.map((i) => {
                const wa = waLink(i.phone);
                return (
                  <tr key={i.id}>
                    <td className={`${td} font-semibold`}>{i.name}</td>
                    <td className={`${td} text-panel-muted`}>{i.phone}</td>
                    <td className={`${td} text-panel-muted`}>{i.email}</td>
                    <td className={`${td} whitespace-nowrap text-panel-muted`}>{fmtFechaHora(i.created_at)}</td>
                    <td className={td}>{i.whatsapp_click_at ? <Estado tono="ok">Entró</Estado> : <Estado tono="aviso">Falta entrar</Estado>}</td>
                    <td className={`${td} text-right`}>
                      {wa && (
                        <a href={wa} target="_blank" rel="noreferrer" aria-label={`WhatsApp de ${i.name}`} className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-panel-line-strong text-[#1faa53]">
                          <IconoWhatsapp className="h-3.5 w-3.5" />
                        </a>
                      )}
                    </td>
                  </tr>
                );
              })}
            </TablaPanel>
          )}
          {compras.length > 0 && (
            <TablaPanel titulo="Curso online" cuenta={compras.length} cabeceras={["Email", "Plan", "Compró", "Estado"]}>
              {compras.map((c) => (
                <tr key={c.email + c.purchased_at}>
                  <td className={`${td} font-semibold`}>{c.email}</td>
                  <td className={`${td} text-panel-muted`}>{nombrePlan(c.plan)}</td>
                  <td className={`${td} text-panel-muted`}>{fmtFecha(c.purchased_at)}</td>
                  <td className={td}>{c.refunded_at ? <Estado tono="rojo">Reembolsada</Estado> : <Estado tono="ok">Activa</Estado>}</td>
                </tr>
              ))}
            </TablaPanel>
          )}
        </>
      )}
    </Tarjeta>
  );
}
