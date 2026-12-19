"use client";

import { useEffect, useMemo, useRef, useState } from "react";

export type Participante = { id: string; nombre: string; grupo: number };
type Registro = { id: string; nombre: string; grupo: number; premio: string; presente: boolean };
type Vista = "1" | "2" | "3" | "todos";

// v2: empieza limpio (se descarta lo que haya quedado guardado de pruebas anteriores).
const LLAVE = "sorteo-clase-gratis-v2";
const VERDE = "#5dff94";

const alAzar = (n: number) => {
  const a = new Uint32Array(1);
  crypto.getRandomValues(a);
  return a[0] % n;
};

// Nombres en formato "Juan Pérez" aunque se hayan escrito en mayúsculas.
const bonito = (t: string) => t.trim().toLowerCase().replace(/(^|[\s'-])(\p{L})/gu, (_, a: string, b: string) => a + b.toUpperCase());

export default function Sorteo({ participantes }: { participantes: Participante[] }) {
  const [vista, setVista] = useState<Vista>("3");
  const [premio, setPremio] = useState("");
  const [sacados, setSacados] = useState<string[]>([]); // ya confirmados: no vuelven a salir
  const [historial, setHistorial] = useState<Registro[]>([]);
  const [fase, setFase] = useState<"listo" | "girando" | "ganador">("listo");
  const [mostrado, setMostrado] = useState("");
  const [tick, setTick] = useState(0);
  const [ganador, setGanador] = useState<Participante | null>(null);
  const [cajon, setCajon] = useState(false);
  const [verLista, setVerLista] = useState(false);
  const [confirmarBorrar, setConfirmarBorrar] = useState(false);
  const [sonido, setSonido] = useState(true);
  const [pantallaCompleta, setPantallaCompleta] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const audio = useRef<AudioContext | null>(null);

  useEffect(() => {
    try {
      const g = JSON.parse(localStorage.getItem(LLAVE) ?? "null") as { sacados: string[]; historial: Registro[] } | null;
      if (g) {
        setSacados(g.sacados ?? []);
        setHistorial(g.historial ?? []);
      }
      localStorage.removeItem("sorteo-clase-gratis-v1");
    } catch {}
  }, []);
  // Solo se guarda lo confirmado ("Está presente" o "No está"): un sorteo a medias no queda registrado.
  const guardar = (s: string[], h: Registro[]) => {
    try {
      localStorage.setItem(LLAVE, JSON.stringify({ sacados: s, historial: h }));
    } catch {}
  };
  useEffect(() => () => void (timer.current && clearTimeout(timer.current)), []);
  useEffect(() => {
    const f = () => setPantallaCompleta(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", f);
    return () => document.removeEventListener("fullscreenchange", f);
  }, []);

  const delGrupo = useMemo(() => participantes.filter((p) => vista === "todos" || p.grupo === Number(vista)), [participantes, vista]);
  const disponibles = useMemo(() => delGrupo.filter((p) => !sacados.includes(p.id)), [delGrupo, sacados]);
  const cuenta = (g: number) => participantes.filter((p) => p.grupo === g).length;

  const nota = (freq: number, dur: number, tipo: OscillatorType = "sine", vol = 0.06, retraso = 0) => {
    if (!sonido) return;
    try {
      audio.current ??= new AudioContext();
      const ctx = audio.current;
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = tipo;
      o.frequency.value = freq;
      const t0 = ctx.currentTime + retraso;
      g.gain.setValueAtTime(vol, t0);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      o.connect(g).connect(ctx.destination);
      o.start(t0);
      o.stop(t0 + dur);
    } catch {}
  };

  function sortear() {
    if (fase === "girando" || disponibles.length === 0) return;
    const elegido = disponibles[alAzar(disponibles.length)];
    setGanador(null);
    setFase("girando");
    let paso = 0;
    const total = 30;
    const girar = () => {
      paso++;
      if (paso >= total) {
        setMostrado(bonito(elegido.nombre));
        setTick((t) => t + 1);
        setGanador(elegido);
        setFase("ganador");
        [523, 659, 784].forEach((f, i) => nota(f, 0.4, "triangle", 0.08, i * 0.1));
        return;
      }
      setMostrado(bonito(delGrupo[alAzar(delGrupo.length)].nombre));
      setTick((t) => t + 1);
      nota(520 + paso * 12, 0.04, "square", 0.02);
      timer.current = setTimeout(girar, 50 + Math.pow(paso / total, 3) * 520);
    };
    girar();
  }

  // Confirma al sorteado: "presente" = ganó; "no está" = queda fuera y sale otro. En ambos casos no vuelve a salir.
  function cerrar(presente: boolean, otra: boolean) {
    if (!ganador) return;
    const h = [{ id: ganador.id, nombre: bonito(ganador.nombre), grupo: ganador.grupo, premio: premio.trim(), presente }, ...historial];
    const s = [...sacados, ganador.id];
    setHistorial(h);
    setSacados(s);
    guardar(s, h);
    setGanador(null);
    setMostrado("");
    setFase("listo");
    if (otra) setTimeout(sortear, 80);
  }

  // Si se tocó por error: no queda registrado y la persona sigue en el sorteo.
  function anular() {
    setGanador(null);
    setMostrado("");
    setFase("listo");
  }

  function reiniciar() {
    setSacados([]);
    setHistorial([]);
    setGanador(null);
    setMostrado("");
    setFase("listo");
    setConfirmarBorrar(false);
    guardar([], []);
  }

  // Teclado: Espacio = sortear · P = presente · N = no está · Esc = anular.
  const teclas = useRef<(e: KeyboardEvent) => void>(() => {});
  teclas.current = (e) => {
    const t = e.target as HTMLElement;
    if (t.tagName === "INPUT" || cajon) return;
    if (fase !== "ganador" && (e.code === "Space" || e.code === "Enter")) {
      e.preventDefault();
      sortear();
    } else if (fase === "ganador" && e.key.toLowerCase() === "p") cerrar(true, false);
    else if (fase === "ganador" && e.key.toLowerCase() === "n") cerrar(false, true);
    else if (fase === "ganador" && e.key === "Escape") anular();
  };
  useEffect(() => {
    const f = (e: KeyboardEvent) => teclas.current(e);
    window.addEventListener("keydown", f);
    return () => window.removeEventListener("keydown", f);
  }, []);

  const pantalla = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void document.documentElement.requestFullscreen?.();
  };

  const ganadores = historial.filter((h) => h.presente);
  const pill = "touch-manipulation select-none rounded-full px-3.5 py-1.5 text-[13px] font-medium transition active:scale-95 disabled:opacity-40";
  const suave = "bg-white/[0.07] text-white/80 hover:bg-white/[0.12]";

  return (
    <div className="fixed inset-0 z-[100] flex flex-col overflow-hidden bg-[#0a0a0b] font-sans text-white">
      <style>{`
        @keyframes so-entra{0%{opacity:0;transform:translateY(24%)}100%{opacity:1;transform:none}}
        @keyframes so-gana{0%{opacity:0;transform:scale(.94)}100%{opacity:1;transform:scale(1)}}
        @media (prefers-reduced-motion:reduce){.so-anim{animation:none!important}}
      `}</style>

      {/* Barra de arriba: discreta, se resalta al pasar el mouse */}
      <header className="flex flex-wrap items-center justify-between gap-3 px-6 py-5 sm:px-10">
        <div className="flex items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo-lno.png" alt="" className="h-8 w-8 rounded-lg" />
          <p className="text-[14px] font-semibold tracking-tight text-white/90">La Nueva Ola Academy</p>
        </div>
        <div className="flex flex-wrap items-center gap-2 opacity-60 transition-opacity hover:opacity-100 focus-within:opacity-100">
          {(["1", "2", "3", "todos"] as Vista[]).map((v) => {
            const activo = vista === v;
            const n = v === "todos" ? participantes.length : cuenta(Number(v));
            return (
              <button key={v} type="button" disabled={fase === "girando"} onClick={() => setVista(v)} className={`${pill} ${activo ? "bg-white text-[#0a0a0b]" : suave}`}>
                {v === "todos" ? "Todos" : `Grupo ${v}`} <span className={activo ? "text-[#0a0a0b]/50" : "text-white/40"}>{n}</span>
              </button>
            );
          })}
          <span className="mx-1 h-4 w-px bg-white/15" />
          <button type="button" onClick={() => setSonido((s) => !s)} className={`${pill} ${suave}`} aria-label="Sonido">{sonido ? "Sonido" : "Mudo"}</button>
          <button type="button" onClick={pantalla} className={`${pill} ${suave}`}>{pantallaCompleta ? "Salir de pantalla completa" : "Pantalla completa"}</button>
          <button type="button" onClick={() => setCajon(true)} className={`${pill} ${suave}`}>Historial {historial.length > 0 ? historial.length : ""}</button>
          <a href="/panel/captacion" className={`${pill} text-white/60 hover:text-white`}>Salir</a>
        </div>
      </header>

      {/* Escenario */}
      <main className="flex min-h-0 flex-1 flex-col items-center justify-center px-8 text-center">
        <input
          value={premio}
          onChange={(e) => setPremio(e.target.value)}
          placeholder="¿Qué se sortea?"
          className="mb-8 w-full max-w-md border-b border-white/10 bg-transparent pb-2 text-center text-[clamp(1.1rem,1.8vw,1.6rem)] font-medium text-white/80 outline-none placeholder:text-white/25 focus:border-white/40"
        />

        {fase === "listo" && (
          <div className="flex flex-col items-center">
            <p className="text-[clamp(2.2rem,6.5vw,6rem)] font-bold leading-[1] tracking-[-0.04em]">{disponibles.length > 0 ? "Sorteo" : "No queda nadie"}</p>
            <p className="mt-5 text-[clamp(1rem,1.6vw,1.4rem)] text-white/45">
              {disponibles.length} {disponibles.length === 1 ? "persona" : "personas"}{vista === "todos" ? "" : ` · Grupo ${vista}`}
            </p>
          </div>
        )}

        {fase !== "listo" && (
          <div className="flex w-full max-w-[94vw] flex-col items-center">
            <p
              key={tick}
              className={`so-anim text-balance font-bold leading-[1] tracking-[-0.045em] ${mostrado.length > 22 ? "text-[clamp(2.4rem,7.5vw,6.5rem)]" : "text-[clamp(3rem,10vw,9rem)]"} ${fase === "ganador" ? "text-white" : "text-white/45"}`}
              style={{ animation: fase === "ganador" ? "so-gana .35s ease-out both" : "so-entra .12s ease-out both" }}
            >
              {mostrado}
            </p>
            {fase === "ganador" && ganador && <p className="mt-6 text-[clamp(1rem,1.6vw,1.4rem)]" style={{ color: VERDE }}>Grupo {ganador.grupo} · ¿Está presente?</p>}
          </div>
        )}
      </main>

      {/* Botones */}
      <footer className="px-6 pb-8 pt-4 sm:px-10">
        {ganadores.length > 0 && fase === "listo" && (
          <div className="mx-auto mb-5 flex max-w-5xl flex-wrap justify-center gap-x-5 gap-y-1 text-[13px] text-white/45">
            {ganadores.slice(0, 5).map((g, i) => (
              <span key={g.id + i}>
                {g.premio ? `${g.premio}: ` : ""}
                <span className="text-white/75">{g.nombre}</span>
              </span>
            ))}
          </div>
        )}
        {fase === "ganador" ? (
          <div className="mx-auto max-w-3xl">
            <div className="grid gap-3 sm:grid-cols-2">
              <button type="button" onClick={() => cerrar(true, false)} className="touch-manipulation select-none rounded-full px-8 py-4 text-[clamp(1.05rem,1.8vw,1.4rem)] font-bold text-[#04130a] transition active:scale-95" style={{ background: VERDE }}>
                Está presente
              </button>
              <button type="button" onClick={() => cerrar(false, true)} className="touch-manipulation select-none rounded-full border border-white/25 px-8 py-4 text-[clamp(1.05rem,1.8vw,1.4rem)] font-semibold text-white transition active:scale-95">
                No está, sortear otra
              </button>
            </div>
            <button type="button" onClick={anular} className="mx-auto mt-3 block touch-manipulation px-4 py-2 text-[13px] text-white/40 underline-offset-4 hover:text-white/70 hover:underline">
              Anular este sorteo (fue sin querer)
            </button>
          </div>
        ) : (
          <div className="mx-auto max-w-md">
            <button
              type="button"
              onClick={sortear}
              disabled={fase === "girando" || disponibles.length === 0}
              className="w-full touch-manipulation select-none rounded-full px-8 py-5 text-[clamp(1.2rem,2vw,1.7rem)] font-bold text-[#04130a] transition active:scale-95 disabled:opacity-40"
              style={{ background: VERDE }}
            >
              {fase === "girando" ? "Sorteando…" : "Sortear"}
            </button>
            <p className="mt-3 text-center text-[12px] text-white/30">Espacio: sortear · P: presente · N: no está · Esc: anular</p>
          </div>
        )}
      </footer>

      {/* Historial y participantes */}
      {cajon && (
        <div className="absolute inset-0 z-20 flex justify-end bg-black/60" onClick={() => setCajon(false)}>
          <aside className="h-full w-full max-w-md overflow-y-auto border-l border-white/10 bg-[#0f0f11] p-6" onClick={(e) => e.stopPropagation()}>
            <div className="mb-5 flex items-center justify-between">
              <p className="text-lg font-semibold">Sorteados ({historial.length})</p>
              <button type="button" onClick={() => setCajon(false)} className={`${pill} ${suave}`}>Cerrar</button>
            </div>
            {historial.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-white/15 p-4 text-[14px] text-white/50">Todavía no se sorteó a nadie. Nadie se repite: quien ya salió no vuelve a entrar al sorteo.</p>
            ) : (
              <ul className="divide-y divide-white/10 overflow-hidden rounded-2xl border border-white/10">
                {historial.map((r, i) => (
                  <li key={r.id + i} className="flex items-center justify-between gap-3 px-4 py-3">
                    <div className="min-w-0">
                      <p className="truncate text-[15px] font-semibold">{r.nombre}</p>
                      <p className="text-[12px] text-white/45">Grupo {r.grupo}{r.premio ? ` · ${r.premio}` : ""}</p>
                    </div>
                    <span className={`shrink-0 rounded-full px-3 py-1 text-[12px] font-semibold ${r.presente ? "text-[#04130a]" : "bg-white/10 text-white/55"}`} style={r.presente ? { background: VERDE } : undefined}>{r.presente ? "Ganó" : "No estaba"}</span>
                  </li>
                ))}
              </ul>
            )}
            <div className="mt-5 flex flex-wrap gap-2">
              <button type="button" onClick={() => setVerLista((v) => !v)} className={`${pill} ${suave}`}>{verLista ? "Ocultar participantes" : `Ver participantes (${delGrupo.length})`}</button>
              {(historial.length > 0 || sacados.length > 0) &&
                (confirmarBorrar ? (
                  <>
                    <button type="button" onClick={reiniciar} className={`${pill} bg-[#ff5a5f] text-white`}>Sí, borrar todo</button>
                    <button type="button" onClick={() => setConfirmarBorrar(false)} className={`${pill} ${suave}`}>Cancelar</button>
                  </>
                ) : (
                  <button type="button" onClick={() => setConfirmarBorrar(true)} className={`${pill} border border-white/20 text-white/70`}>Empezar de cero</button>
                ))}
            </div>
            {verLista && (
              <ul className="mt-4 grid gap-y-1 text-[14px]">
                {delGrupo.map((p) => (
                  <li key={p.id} className={sacados.includes(p.id) ? "text-white/25 line-through" : "text-white/75"}>{bonito(p.nombre)}</li>
                ))}
              </ul>
            )}
          </aside>
        </div>
      )}
    </div>
  );
}
