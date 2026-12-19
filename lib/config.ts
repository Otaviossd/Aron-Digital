// Precios del curso: pago único (sin suscripción). Se cambian acá y en las ofertas de la Hotmart.
export const PRECOS = {
  // 1 año de acceso
  anual: { valor: 50, rotulo: "Acceso 1 año", detalle: "pago único, acceso por 12 meses" },
  // Para siempre, con todas las actualizaciones
  vitalicio: { valor: 70, rotulo: "Acceso vitalicio", detalle: "pago único, para siempre y con todas las actualizaciones" },
  // Precio de lanzamiento: vitalicio al precio del anual con 50% de descuento, solo para las primeras personas
  promo: { valor: 25, vagas: 50, mostrarCuposDesde: 30, /* ventas a partir de las cuales se muestra "Quedan X cupos" */ rotulo: "Precio de lanzamiento", detalle: "acceso vitalicio al precio promocional" },
  // Funil de entrada: Módulo 1 completo + 2 clases del Módulo 2, por US$1. Tiene DIAS_UPGRADE_TRIAL
  // días para pasar al precio de lanzamiento (promo) antes de que vuelva al precio normal.
  trial: { valor: 1, rotulo: "Accedé por US$1", detalle: "Módulo 1 completo + 2 clases del Módulo 2 + partes 1 y 2 del Corte 01, para que veas la plataforma por dentro" },
} as const;

// Días que tiene quien entró por US$1 para pasar a la promo de US$25 (después vuelve al precio normal).
export const DIAS_UPGRADE_TRIAL = 3;

// Links de checkout de la Hotmart (uno por oferta). Se definen en la Vercel; sin ellos el botón queda como "próximamente".
// Links fijos de las 3 ofertas. No dependen de variables de la Vercel, para que un valor viejo allá no mande al checkout antiguo.
export const CHECKOUT_URLS = {
  anual: "https://pay.hotmart.com/L108130682Q?off=snaqp8m9&checkoutMode=10",
  vitalicio: "https://pay.hotmart.com/L108130682Q?off=xz9l3slm&checkoutMode=10",
  // Oferta del funil de US$1 (código 07w3uzmy).
  trial: process.env.NEXT_PUBLIC_HOTMART_URL_TRIAL || "https://pay.hotmart.com/L108130682Q?off=07w3uzmy&checkoutMode=10",
  promo: "https://pay.hotmart.com/L108130682Q?off=zpu4tvlu&checkoutMode=10",
} as const;

// Códigos de las 3 ofertas de la Hotmart (el valor de "off" en cada link). El webhook los usa para saber qué plan se compró.
export const OFERTAS_HOTMART = { promo: "zpu4tvlu", anual: "snaqp8m9", vitalicio: "xz9l3slm", trial: "07w3uzmy" } as const;

// Pon NEXT_PUBLIC_PROMO_ACTIVA=0 en la Vercel para cerrar la promo de lanzamiento a mano.
export const PROMO_ACTIVA = process.env.NEXT_PUBLIC_PROMO_ACTIVA !== "0";

// La promo de lanzamiento duró 3 días (24 a 26 de noviembre), se extendió 2 días más (hasta el 29) y
// otra semana (hasta el 7 de diciembre), porque las campañas de anuncios seguían prometiendo "precio de lanzamiento".
// Pasada esta fecha (hora de Paraguay) la oferta de lanzamiento desaparece sola del sitio. Se puede cambiar con NEXT_PUBLIC_PROMO_FIN.
export const PROMO_FIN = process.env.NEXT_PUBLIC_PROMO_FIN || "2026-12-07T23:59:59-03:00";

export const DIAS_REEMBOLSO = 7;

export const BRAND = process.env.NEXT_PUBLIC_BRAND_NAME ?? "La Nueva Ola Academy";

// Pixel de Meta (Facebook/Instagram Ads), para que el tráfico pago pueda optimizar por Lead/compra.
// Para cambiarlo sin tocar el código: NEXT_PUBLIC_META_PIXEL_ID en la Vercel.
export const META_PIXEL_ID = process.env.NEXT_PUBLIC_META_PIXEL_ID || "1145021861611170";

// Grupo de WhatsApp da lista de espera (link de convite sem os parâmetros de rastreio do compartilhamento).
// Para trocar sem mexer no código, defina NEXT_PUBLIC_WHATSAPP_GROUP_URL na Vercel.
export const WHATSAPP_GRUPO_URL =
  process.env.NEXT_PUBLIC_WHATSAPP_GROUP_URL || "https://chat.whatsapp.com/B4wYyWa1Lfj0pvgbkY93yg";

// Grupo de WhatsApp de los ALUMNOS (quienes ya compraron). Distinto del grupo de la lista de espera.
// Para cambiarlo sin tocar el código: NEXT_PUBLIC_WHATSAPP_ALUMNOS_URL en Vercel.
export const WHATSAPP_ALUMNOS_URL =
  process.env.NEXT_PUBLIC_WHATSAPP_ALUMNOS_URL || "https://chat.whatsapp.com/HXl5PCWAVzUKxLkN8ZiaN8";

// Clase gratuita presencial en la LNO Academy (20/12/2026). El grupo 1 ya se llenó: quien se inscribe ahora entra al grupo 2.
// Links fijos (no dependen de variables de la Vercel, para que un valor viejo allá no mande al grupo lleno).
export const WHATSAPP_EVENTO_GRUPO1_URL = "https://chat.whatsapp.com/FEoVD8iYyzHHU0l5MrVNPp";
export const WHATSAPP_EVENTO_URL = "https://chat.whatsapp.com/KD166UHsbfT3ZjCAoey5wN?s=cl&p=i&iam=2";

// Datos de la clase gratuita presencial. Para mover la fecha o el cupo, cambiar solo acá.
export const EVENTO = {
  slug: "clase-gratis-2026-12-20",
  fecha: "2026-12-20",
  fechaTexto: "Domingo 20 de diciembre",
  hora: "09:00",
  inicio: "2026-12-20T09:00:00-03:00", // para la cuenta regresiva (hora de Paraguay)
  horaTexto: "09:00 hs (Paraguay)",
  lugar: "LNO Academy",
  direccionTexto: "LNO Academy",
  mapsUrl: "https://maps.app.goo.gl/Qx9Zmmi625sPqdpx7?g_st=iw",
  metaInscritos: 500,
} as const;

// Segunda tanda de la misma clase: sábado 19/12 a las 19:30. Las tandas del domingo (grupo 1 y 2) ya están llenas.
// Las inscripciones se guardan en el mismo evento (EVENTO.slug) con grupo = 3, así el panel las cuenta juntas.
// Link fijo (no depende de variables de la Vercel).
export const WHATSAPP_EVENTO_SABADO_URL = "https://chat.whatsapp.com/Kwyo010T0z9GhfkgTz8dMo?s=cl&p=i&iam=2";
export const SABADO = {
  grupo: 3,
  fecha: "2026-12-19",
  fechaTexto: "Sábado 19 de diciembre",
  hora: "19:30",
  inicio: "2026-12-19T19:30:00-03:00", // para la cuenta regresiva (hora de Paraguay)
  horaTexto: "19:30 hs (Paraguay)",
} as const;

// Alias/CBU de transferencia para que los alumnos de la academia presencial paguen la cuota mensual
// (no hay cobro automático por tarjeta todavía). Se muestra en el email de recordatorio solo si está
// definido. Para activarlo: NEXT_PUBLIC_ACADEMIA_ALIAS_PAGO en Vercel (ej. "alias.lno.academy").
export const ACADEMIA_ALIAS_PAGO = process.env.NEXT_PUBLIC_ACADEMIA_ALIAS_PAGO || null;

// Soporte al alumno. Para cambiar el email sin tocar el código: NEXT_PUBLIC_SUPPORT_EMAIL en Vercel.
export const SOPORTE_EMAIL = process.env.NEXT_PUBLIC_SUPPORT_EMAIL || "soportelnoacademy@gmail.com";

// WhatsApp de soporte (distinto del grupo de alumnos). Define NEXT_PUBLIC_WHATSAPP_SOPORTE_URL en la
// Vercel con el link de wa.me/+595... apenas Otávio lo tenga; mientras tanto no se muestra el botón.
export const WHATSAPP_SOPORTE_URL = process.env.NEXT_PUBLIC_WHATSAPP_SOPORTE_URL || null;

// Días que los bonos (y algunas clases) quedan bloqueados después de la compra.
export const DIAS_BONO = 7;

// Páginas públicas del sitio, para el panel del equipo (/admin/enlaces).
// Cuando la página de ventas esté lista, cambia `lista` a true y aparece el enlace para copiar.
export const PAGINAS = [
  { nombre: "Página de captura", ruta: "/captura", detalle: "Lista de espera: email y grupo de WhatsApp", lista: true },
  { nombre: "Página de ventas (funil de US$1)", ruta: "/ventas", detalle: "El funil oficial: entra por US$1 y pasa a la promo desde adentro", lista: true },
  { nombre: "Página de venta directa", ruta: "/ventas-completa", detalle: "Para quien ya quiere comprar el curso completo de una vez, sin pasar por el US$1 (ideal para mandar por WhatsApp)", lista: true },
  { nombre: "Checkout (US$1)", ruta: "/ventas#comprar", detalle: "Lleva directo al formulario de entrada por US$1; ideal para anuncios", lista: true },
  { nombre: "Gracias: compra aprobada", ruta: "/gracias", detalle: "Hotmart > URL para Compras Aprobadas", lista: true },
  { nombre: "Gracias: pago pendiente", ruta: "/gracias/pendiente", detalle: "Hotmart > URL para Compras a la espera de pago", lista: true },
  { nombre: "Gracias: pago en análisis", ruta: "/gracias/analisis", detalle: "Hotmart > URL para Compras a la Espera del Análisis de Crédito", lista: true },
  { nombre: "Acceso de alumnos", ruta: "/entrar", detalle: "Login de la área de miembros (link para la Hotmart: área de miembros externa)", lista: true },
  { nombre: "Inscripción a la academia presencial (QR del evento)", ruta: "/academia", detalle: "Elegir turma (iniciante, avanzado, The Barber Legacy), pagar por alias y adjuntar el comprobante de la primera mensualidad", lista: true },
  { nombre: "Clase gratis presencial, sábado (19/12 19:30)", ruta: "/clase-sabado", detalle: "Misma clase, tanda nueva solo para gente que no esté anotada en el domingo; al anotarse entra al grupo 3 de WhatsApp", lista: true },
  { nombre: "Clase gratis presencial (20/12)", ruta: "/clase-gratis", detalle: "Inscripción con nombre, email y WhatsApp para la clase gratuita en la LNO Academy; al anotarse entra al grupo de WhatsApp del evento", lista: true },
] as const;

// Módulo extra (order bump / venta posterior dentro del área de alumnos). Un solo producto en la Hotmart.
// Es un módulo completo (varias clases), no una clase suelta. Gratis para quien compró con el precio de
// lanzamiento (promo = true en subscriptions); para el resto sigue siendo un upsell pago (ver tiene_extra()).
export const EXTRA = {
  titulo: "Cómo crecer en redes sociales como barbero",
  descripcion: "Un módulo completo, aparte del curso, donde Aaron te muestra qué publicar, cómo mostrar tus cortes para que la gente quiera reservar y cómo convertir a tus seguidores en clientes.",
  valor: 10,
  valorAntes: 20, // precio "de" tachado
  diasPrecio: 15, // el precio de alumno (US$10) dura 15 días desde la compra del curso; después vuelve a US$20 (lo calcula el sitio)
  portada: "/extra/portada.webp", // portada cuadrada de la clase (también se usa de miniatura)
  portadaChica: "/extra/portada-chica.webp",
  checkoutUrl: process.env.NEXT_PUBLIC_HOTMART_URL_EXTRA, // oferta de US$10 (precio de alumno)
  // Link del precio normal (US$20). Si no se define, se usa el mismo link sin el parámetro "off" (la oferta base del producto).
  checkoutUrlNormal: process.env.NEXT_PUBLIC_HOTMART_URL_EXTRA_NORMAL,
  videoUrl: process.env.NEXT_PUBLIC_EXTRA_VIDEO_URL, // enlace "embed" (YouTube no listado, Vimeo, Drive...) — ya no se usa, queda por compatibilidad
  // Las 6 clases del módulo (provisorio: títulos genéricos "Clase N" hasta tener los nombres reales;
  // se editan acá cuando estén definidos, sin mostrarle al alumno que faltan).
  lecciones: [
    { titulo: "Clase 1", videoUrl: process.env.NEXT_PUBLIC_EXTRA_VIDEO_URL_1 },
    { titulo: "Clase 2", videoUrl: process.env.NEXT_PUBLIC_EXTRA_VIDEO_URL_2 },
    { titulo: "Clase 3", videoUrl: process.env.NEXT_PUBLIC_EXTRA_VIDEO_URL_3 },
    { titulo: "Clase 4", videoUrl: process.env.NEXT_PUBLIC_EXTRA_VIDEO_URL_4 },
    { titulo: "Clase 5", videoUrl: process.env.NEXT_PUBLIC_EXTRA_VIDEO_URL_5 },
    { titulo: "Clase 6", videoUrl: process.env.NEXT_PUBLIC_EXTRA_VIDEO_URL_6 },
  ],
} as const;

// Cupones de recuperación (se crean en la Hotmart, con fecha de vencimiento real). Los emails solo muestran el código.
export const CUPONES = {
  diez: process.env.NEXT_PUBLIC_CUPON_10 || "LNO10",
  veinte: process.env.NEXT_PUBLIC_CUPON_20 || "LNO20",
} as const;

// Fecha de apertura de las inscripciones (día 0 del lanzamiento), formato AAAA-MM-DD. La secuencia de captura se calcula
// contra esta fecha: quien entra tarde recibe solo los emails que faltan.
// Fijo en el código (no depende de una variable de la Vercel, para que un valor viejo no lo cambie).
// La captura va del 5 al 10 de noviembre. La apertura se movió del 11 al 14, después al martes 17,
// después al miércoles 18 a las 17:00, después al jueves 19 a las 17:00, después al sábado 21 a las
// 12:00, después al lunes 23 a las 8:00, y por último al martes 24 a las 12:00 (hora de Paraguay).
export const CAPTURA_INICIO = "2026-11-05";
export const FECHA_LANZAMIENTO = "2026-11-24";
export const LANZAMIENTO_APERTURA = `${FECHA_LANZAMIENTO}T12:00:00-03:00`;

// Costos para el panel de Finanzas. Cuando la Hotmart informa la tarifa real de una venta (webhook) se usa esa;
// estos valores solo estiman las ventas donde no vino. Confirmalos en tu cuenta de Hotmart y ajustalos acá.
export const COSTOS = {
  tarifaHotmartPct: 9.9, // % que cobra la Hotmart por venta
  tarifaHotmartFija: 0.5, // US$ fijos por venta
  parteCoprodutor: 50, // % de lo que queda después de la tarifa que corresponde al coproductor (si el webhook no lo informa)
} as const;

// Pago por transferencia en guaraníes (alias / QR). Cambiá los datos con las variables de la Vercel
// NEXT_PUBLIC_PAGO_ALIAS y NEXT_PUBLIC_PAGO_TITULAR; el QR va en public/pago/qr.png.
// Alias para pagar la matrícula y la primera mensualidad de la academia presencial. Si no hay uno propio
// (NEXT_PUBLIC_ACADEMIA_ALIAS_INSCRIPCION en Vercel), usa el mismo alias de los pagos por transferencia.
export const ACADEMIA_INSCRIPCION_PAGO = {
  alias: process.env.NEXT_PUBLIC_ACADEMIA_ALIAS_INSCRIPCION || process.env.NEXT_PUBLIC_PAGO_ALIAS || "0994518139",
  titular: process.env.NEXT_PUBLIC_ACADEMIA_TITULAR_INSCRIPCION || process.env.NEXT_PUBLIC_PAGO_TITULAR || "María Alice",
} as const;

export const PAGO_TRANSFERENCIA = {
  alias: process.env.NEXT_PUBLIC_PAGO_ALIAS || "0994518139",
  titular: process.env.NEXT_PUBLIC_PAGO_TITULAR || "María Alice",
  qr: "" as string, // si más adelante hay QR: "/pago/qr.png" (archivo en public/pago)
  gs: { trial: 6000, promo: 150000 },
  usd: { trial: 1, promo: 25 },
} as const;

// Venta por WhatsApp (página principal): precios en guaraníes y número que recibe los mensajes.
export const WHATSAPP_VENTAS_NUMERO = "595994518139";
export const PRECIOS_GS = {
  anual: { valor: 300000, nombre: "Acceso de 1 año" },
  vitalicio: { valor: 420000, nombre: "Acceso vitalicio" },
  // El plan que más conviene: vitalicio + módulo «Cómo crecer en redes sociales como barbero».
  completo: { valor: 500000, antes: 720000, nombre: "Vitalicio + Cómo crecer en redes" },
} as const;
export const gs = (n: number) => `Gs ${n.toLocaleString("es-PY").replace(/,/g, ".")}`;
export function linkWhatsAppVenta(plan: "anual" | "vitalicio" | "completo") {
  const p = PRECIOS_GS[plan];
  const msg = `¡Hola! Quiero el curso online de barbería, ${plan === "anual" ? "plan de 1 año" : plan === "vitalicio" ? "plan vitalicio" : "plan vitalicio + Cómo crecer en redes sociales"} (${gs(p.valor)}). ¿Cómo hago para pagar?`;
  return `https://wa.me/${WHATSAPP_VENTAS_NUMERO}?text=${encodeURIComponent(msg)}`;
}
