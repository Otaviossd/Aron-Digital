// Ayudante para disparar eventos del Pixel de Meta desde cualquier componente cliente.
// Nunca debe romper la página: si el pixel no cargó (bloqueado, offline, etc.), se ignora.
// eventID: el mismo id que manda el servidor por la Conversions API, para que Meta no cuente dos veces.
type Fbq = (...args: unknown[]) => void;

export function fbTrack(evento: string, params?: Record<string, unknown>, opciones?: { eventID?: string }) {
  try {
    const fbq = (window as unknown as { fbq?: Fbq }).fbq;
    if (!fbq) return;
    if (opciones?.eventID) fbq("track", evento, params, { eventID: opciones.eventID });
    else fbq("track", evento, params);
  } catch {
    /* el pixel nunca puede romper la página */
  }
}
