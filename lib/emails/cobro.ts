// Recordatorio de cuota mensual de la academia presencial. No es un cobro automático por tarjeta
// (todavía no hay pasarela configurada): el alumno transfiere y la secretaria marca el pago a mano
// en /panel/academia.
import { bloque, layoutEmail, parrafo, titulo } from "./layout.ts";

export const ASUNTO_COBRO = "Tu cuota de la academia está por vencer";

const fuerte = (t: string) => `<strong style="color:#ffffff">${t}</strong>`;

type Datos = { nombre: string; valorTexto: string; vencimientoTexto: string; alias: string | null; marca: string };

export function htmlCobro({ nombre, valorTexto, vencimientoTexto, alias, marca }: Datos) {
  return layoutEmail({
    preheader: `Tu cuota de ${marca} vence el ${vencimientoTexto}.`,
    cuerpo: `
      ${titulo(`Hola, ${nombre.split(" ")[0]}`)}
      ${parrafo(`Te recordamos que tu cuota de la academia vence el ${fuerte(vencimientoTexto)}.`)}
      ${bloque(`${fuerte(valorTexto)}<br/>Cuota mensual de ${marca}`)}
      ${alias ? parrafo(`Podés transferir al alias <strong style="color:#ffffff">${alias}</strong> y avisarnos cuando lo hagas.`) : parrafo("Avisanos por WhatsApp para coordinar el pago.")}
      ${parrafo("Cualquier duda, escribinos. ¡Nos vemos en la próxima clase!")}`,
    pie: `Recibís este email porque sos alumno de ${marca}.`,
  });
}
