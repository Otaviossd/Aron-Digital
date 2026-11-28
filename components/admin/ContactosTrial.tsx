import { fmtFechaHora, hace } from "@/lib/admin";
import { Pildora, Seccion, Tabla, Vacio } from "@/components/admin/ui";
import EnviarUrgenteFila from "@/components/admin/EnviarUrgenteFila";

export type ContactoTrial = {
  id: string;
  email: string;
  name: string | null;
  phone: string | null;
  checkout_at: string | null;
  created_at: string;
  converted_at: string | null;
  unsubscribed_at: string | null;
};

const primerNombre = (n: string | null) => (n ?? "").trim().split(/\s+/)[0] ?? "";

function mensajeWa(c: ContactoTrial) {
  const n = primerNombre(c.name);
  return `Hola${n ? ` ${n}` : ""}! Vi que querías entrar al curso de barbería por US$1 y no llegaste a terminar el pago. ¿Pasó algo o te quedó alguna duda? Te ayudo por acá.`;
}

function mailto(c: ContactoTrial) {
  const n = primerNombre(c.name);
  const asunto = "Tu acceso por US$1 sigue disponible";
  const cuerpo = `Hola${n ? ` ${n}` : ""},\n\nVi que querías entrar al curso de barbería por US$1 y no llegaste a terminar el pago. Si tuviste algún problema o te quedó una duda, respondeme este mensaje y te ayudo.\n\nUn abrazo.`;
  return `mailto:${c.email}?subject=${encodeURIComponent(asunto)}&body=${encodeURIComponent(cuerpo)}`;
}

// Todo el que dejó nombre/email/WhatsApp en la oferta de US$1, para no perder ningún lead:
// WhatsApp y email manual con el mensaje ya escrito, y el envío de los emails del sistema.
export default function ContactosTrial({ contactos, urgentePorLead }: { contactos: ContactoTrial[]; urgentePorLead: Map<string, number[]> }) {
  const pendientes = contactos.filter((c) => !c.converted_at && !c.unsubscribed_at).length;
  return (
    <Seccion
      titulo="Contactos de la oferta de US$1"
      sub={`Todos los que dejaron sus datos antes de pagar. ${pendientes} todavía no compraron: escribiles por WhatsApp o email para no perderlos.`}
    >
      {contactos.length === 0 ? (
        <Vacio>Todavía nadie dejó sus datos en la oferta.</Vacio>
      ) : (
        <Tabla cabeceras={["Contacto", "WhatsApp", "Cuándo", "Estado", "Escribirle"]}>
          {contactos.map((c) => {
            const digitos = (c.phone ?? "").replace(/\D/g, "");
            return (
              <tr key={c.id} className={c.converted_at ? "opacity-60" : ""}>
                <td className="px-4 py-3">
                  <p className="font-medium">{c.name || "Sin nombre"}</p>
                  <p className="text-xs text-faint">{c.email}</p>
                </td>
                <td className="whitespace-nowrap px-4 py-3 text-muted">{c.phone ?? "—"}</td>
                <td className="whitespace-nowrap px-4 py-3 text-muted" title={fmtFechaHora(c.checkout_at ?? c.created_at)}>
                  {hace(c.checkout_at ?? c.created_at)}
                </td>
                <td className="px-4 py-3">
                  {c.converted_at ? <Pildora tono="ok">Compró</Pildora> : c.unsubscribed_at ? <Pildora>Baja</Pildora> : <Pildora tono="aviso">No compró</Pildora>}
                </td>
                <td className="px-4 py-3">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {digitos.length >= 8 && (
                      <a
                        href={`https://wa.me/${digitos}?text=${encodeURIComponent(mensajeWa(c))}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="rounded-full bg-accent/10 px-3 py-1.5 text-xs font-medium text-accent transition hover:bg-accent/20"
                      >
                        WhatsApp ↗
                      </a>
                    )}
                    <a href={mailto(c)} className="rounded-full border border-line-strong px-3 py-1.5 text-xs font-medium text-muted transition hover:bg-white/5">
                      Email (Gmail)
                    </a>
                  </div>
                  {!c.converted_at && !c.unsubscribed_at && (
                    <details className="mt-2 text-xs text-faint">
                      <summary className="cursor-pointer select-none">Enviar email del sistema</summary>
                      <div className="mt-2">
                        <EnviarUrgenteFila leadId={c.id} enviados={urgentePorLead.get(c.id) ?? []} />
                      </div>
                    </details>
                  )}
                </td>
              </tr>
            );
          })}
        </Tabla>
      )}
      <p className="mt-3 text-xs text-faint">
        “Email (Gmail)” abre tu programa de correo con el mensaje escrito para que lo revises y lo mandes. “Enviar email del sistema” manda una de las 3 copys del último llamado desde la plataforma.
      </p>
    </Seccion>
  );
}
