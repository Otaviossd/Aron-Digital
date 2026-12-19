"use client";

import { useEffect, useMemo, useRef, useState } from "react";

export type Participante = { id: string; nombre: string; grupo: number };
type Registro = { id: string; nombre: string; grupo: number; premio: string; presente: boolean };
type Vista = "1" | "2" | "3" | "todos";
type Pieza = { id: number; dx: number; dy: number; r: number; c: string; w: number; h: number; d: number };

const LLAVE = "sorteo-clase-gratis-v1";
const VERDE = "#5dff94";
const COLORES = [VERDE, "#ffffff", "#b6ffd0", "#2fd46a", "#e8fff0"];

const alAzar = (n: number) => {
  const a = new Uint32Array(1);
  crypto.getRandomValues(a);
  return a[0] % n;
};
const entre = (a: number, b: number) => a + (alAzar(10000) / 10000) * (b - a);

// Nombres en formato "Juan Pérez" aunque se hayan escrito en mayúsculas.
const bonito = (t: string) => t.trim().toLowerCase().replace(/(^|[\s'-])(\p{L})/gu, (_, a: string, b: string) => a + b.toUpperCase());

export default function Sorteo({ participantes }: { participantes: Participante[] }) {
  const [vista, setVista] = useState<Vista>("3");
  const [premio, setPremio] = useState("");
  const [sacados, setSacados] = useState<string[]>([]);
  const [historial, setHistorial] = useState<Registro[]>([]);
  const [fase, setFase] = useState<"listo" | "girando" | "ganador">("listo");
  const [mostrado, setMostrado] = useState("");
  const [tick, setTick] = useState(0);
  const [ganador, setGanador] = useState<Participante | null>(null);
  const [cajon, setCajon] = useState(false);
  const [verLista, setVerLista] = useState(false);
  const [confirmarBorrar, setConfirmarBorrar] = useState(false);
  const [sonido, setSonido] = useState(true);
  const [confeti, setConfeti] = useState<Pieza[]>([]);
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
    } catch {}
  }, []);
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

  // Sonidos simples (sin archivos): un "tic" al pasar cada nombre y una fanfarria al ganar.
  const nota = (freq: number, dur: number, tipo: OscillatorType = "sine", vol = 0.08, retraso = 0) => {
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

  function lanzarConfeti() {
    const piezas: Pieza[] = Array.from({ length: 90 }, (_, i) => {
      const ang = entre(-Math.PI, 0) + entre(-0.25, 0.25);
      const fuerza = entre(260, 760);
      return { id: i, dx: Math.cos(ang) * fuerza, dy: Math.sin(ang) * fuerza, r: entre(-720, 720), c: COLORES[alAzar(COLORES.length)], w: entre(7, 14), h: entre(12, 26), d: entre(0, 0.25) };
    });
    setConfeti(piezas);
    setTimeout(() => setConfeti([]), 3600);
  }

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
        const s = [...sacados, elegido.id];
        setSacados(s);
        guardar(s, historial);
        setFase("ganador");
        [523, 659, 784, 1047].forEach((f, i) => nota(f, 0.45, "triangle", 0.1, i * 0.11));
        lanzarConfeti();
        return;
      }
      setMostrado(bonito(delGrupo[alAzar(delGrupo.length)].nombre));
      setTick((t) => t + 1);
      nota(520 + paso * 12, 0.05, "square", 0.025);
      timer.current = setTimeout(girar, 50 + Math.pow(paso / total, 3) * 520);
    };
    girar();
  }

  function cerrar(presente: boolean, otra: boolean) {
    if (!ganador) return;
    const h = [{ id: ganador.id, nombre: bonito(ganador.nombre), grupo: ganador.grupo, premio: premio.trim(), presente }, ...historial];
    setHistorial(h);
    guardar(sacados, h);
    setGanador(null);
    setMostrado("");
    setConfeti([]);
    setFase("listo");
    if (otra) setTimeout(sortear, 80);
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

  // Teclado, para manejarlo desde el notebook sin mouse: Espacio = sortear · P = presente · N = no está.
  const teclas = useRef<(e: KeyboardEvent) => void>(() => {});
  teclas.current = (e) => {
    const t = e.target as HTMLElement;
    if (t.tagName === "INPUT" || cajon) return;
    if (fase !== "ganador" && (e.code === "Space" || e.code === "Enter")) {
      e.preventDefault();
      sortear();
    } else if (fase === "ganador" && e.key.toLowerCase() === "p") cerrar(true, false);
    else if (fase === "ganador" && e.key.toLowerCase() === "n") cerrar(false, true);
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
  const chip = "touch-manipulation select-none rounded-full px-4 py-2 text-[14px] font-semibold transition active:scale-95 disabled:opacity-40";
  const nombreLargo = mostrado.length > 22;

  return (
    <div className="fixed inset-0 z-[100] overflow-hidden bg-[#050d08] font-sans text-white">
      <style>{`
        @keyframes so-entra{0%{opacity:0;transform:translateY(38%) scale(.96);filter:blur(6px)}100%{opacity:1;transform:none;filter:none}}
        @keyframes so-gana{0%{transform:scale(.7);opacity:0}55%{transform:scale(1.08);opacity:1}100%{transform:scale(1)}}
        @keyframes so-brilla{0%,100%{opacity:.55;transform:scale(1)}50%{opacity:.9;transform:scale(1.06)}}
        @keyframes so-conf{0%{transform:translate(0,0) rotate(0);opacity:1}70%{opacity:1}100%{transform:translate(var(--dx),calc(var(--dy) + 520px)) rotate(var(--r));opacity:0}}
        @keyframes so-pulso{0%,100%{box-shadow:0 0 0 0 rgba(93,255,148,.55),0 10px 50px rgba(93,255,148,.35)}50%{box-shadow:0 0 0 18px rgba(93,255,148,0),0 10px 70px rgba(93,255,148,.5)}}
        @media (prefers-reduced-motion:reduce){.so-anim{animation:none!important}}
      `}</style>

      {/* Fondo: resplandor verde y retícula suave */}
      <div className="so-anim pointer-events-none absolute left-1/2 top-[42%] h-[90vmin] w-[90vmin] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,rgba(93,255,148,0.28),rgba(93,255,148,0.06)_45%,transparent_70%)]" style={{ animation: fase === "girando" ? "so-brilla 0.9s ease-in-out infinite" : fase === "ganador" ? "so-brilla 2.4s ease-in-out infinite" : undefined }} />
      <div className="pointer-events-none absolute inset-0 opacity-[0.07]" style={{ backgroundImage: "linear-gradient(#fff 1px,transparent 1px),linear-gradient(90deg,#fff 1px,transparent 1px)", backgroundSize: "56px 56px", maskImage: "radial-gradient(ellipse at center,#000 20%,transparent 75%)" }} />

      {/* Barra de arriba */}
      <header className="relative z-10 flex flex-wrap items-center justify-between gap-3 px-5 py-4 sm:px-8">
        <div className="flex items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo-lno.png" alt="" className="h-10 w-10 rounded-xl" />
          <div className="leading-tight">
            <p className="text-[15px] font-bold tracking-tight">La Nueva Ola Academy</p>
            <p className="text-[12px] text-white/55">Sorteo · Clase gratis</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {(["1", "2", "3", "todos"] as Vista[]).map((v) => {
            const activo = vista === v;
            const n = v === "todos" ? participantes.length : cuenta(Number(v));
            return (
              <button key={v} type="button" disabled={fase === "girando"} onClick={() => setVista(v)} className={`${chip} ${activo ? "bg-[#5dff94] text-[#04130a]" : "bg-white/10 text-white/85 hover:bg-white/15"}`}>
                {v === "todos" ? "Todos" : `Grupo ${v}`} <span className={activo ? "text-[#04130a]/60" : "text-white/45"}>· {n}</span>
              </button>
            );
          })}
          <button type="button" onClick={() => setSonido((s) => !s)} className={`${chip} bg-white/10 text-white/85 hover:bg-white/15`} aria-label="Sonido">{sonido ? "🔊" : "🔇"}</button>
          <button type="button" onClick={pantalla} className={`${chip} bg-white/10 text-white/85 hover:bg-white/15`}>{pantallaCompleta ? "Salir de pantalla completa" : "Pantalla completa"}</button>
          <button type="button" onClick={() => setCajon(true)} className={`${chip} bg-white/10 text-white/85 hover:bg-white/15`}>Historial ({historial.length})</button>
          <a href="/panel/captacion" className={`${chip} border border-white/20 text-white/70 hover:bg-white/10`}>Salir</a>
        </div>
      </header>

      {/* Escenario */}
      <main className="relative z-10 flex h-[calc(100%-176px)] min-h-[300px] flex-col items-center justify-center px-6 text-center">
        <div className="mb-5 w-full max-w-xl">
          <input
            value={premio}
            onChange={(e) => setPremio(e.target.value)}
            placeholder="¿Qué se sortea? (ej: Máquina Viggo)"
            className="w-full border-b border-white/15 bg-transparent pb-2 text-center text-[clamp(1.1rem,2.6vw,1.9rem)] font-semibold text-[#5dff94] outline-none placeholder:text-white/30 focus:border-[#5dff94]/70"
          />
        </div>

        {fase === "listo" && (
          <div className="flex flex-col items-center">
            <p className="text-[clamp(2.4rem,8vw,6.5rem)] font-extrabold leading-[0.95] tracking-[-0.04em]">
              {disponibles.length > 0 ? "¿Quién se lleva el premio?" : "Ya no queda nadie para sortear"}
            </p>
            <p className="mt-5 text-[clamp(1rem,2vw,1.5rem)] text-white/55">
              {disponibles.length} {disponibles.length === 1 ? "persona" : "personas"} en el sorteo{vista === "todos" ? "" : ` · Grupo ${vista}`}
            </p>
          </div>
        )}

        {fase !== "listo" && (
          <div className="flex w-full max-w-[96vw] flex-col items-center">
            {fase === "ganador" && <p className="so-anim mb-3 text-[clamp(1rem,2.4vw,1.8rem)] font-bold text-[#5dff94]" style={{ animation: "so-gana .5s ease-out both" }}>¡Tenemos ganador!</p>}
            <p
              key={tick}
              className={`so-anim text-balance font-extrabold leading-[0.98] tracking-[-0.045em] ${nombreLargo ? "text-[clamp(2.6rem,8.5vw,7.5rem)]" : "text-[clamp(3.4rem,12vw,11rem)]"} ${fase === "ganador" ? "text-white drop-shadow-[0_0_40px_rgba(93,255,148,0.55)]" : "text-white/70"}`}
              style={{ animation: fase === "ganador" ? "so-gana .55s cubic-bezier(.2,1.4,.4,1) both" : "so-entra .16s ease-out both" }}
            >
              {mostrado}
            </p>
            {fase === "ganador" && ganador && <p className="mt-5 text-[clamp(1rem,2vw,1.5rem)] text-white/60">Grupo {ganador.grupo} · ¿Está presente?</p>}
            {fase === "girando" && <p className="mt-5 text-[clamp(1rem,2vw,1.5rem)] text-white/45">Sorteando…</p>}
          </div>
        )}

        {/* Confeti */}
        <div className="pointer-events-none absolute left-1/2 top-[48%]">
          {confeti.map((p) => (
            <span key={p.id} className="so-anim absolute block rounded-[2px]" style={{ width: p.w, height: p.h, background: p.c, ["--dx" as string]: `${p.dx}px`, ["--dy" as string]: `${p.dy}px`, ["--r" as string]: `${p.r}deg`, animation: `so-conf 2.6s cubic-bezier(.15,.7,.4,1) ${p.d}s both` }} />
          ))}
        </div>
      </main>

      {/* Botones */}
      <footer className="absolute inset-x-0 bottom-0 z-10 px-5 pb-6 sm:px-8">
        {ganadores.length > 0 && fase !== "ganador" && (
          <div className="mx-auto mb-4 flex max-w-5xl flex-wrap justify-center gap-2">
            {ganadores.slice(0, 6).map((g, i) => (
              <span key={g.id + i} className="rounded-full bg-white/10 px-3.5 py-1.5 text-[13px] text-white/80">
                {g.premio ? <span className="text-[#5dff94]">{g.premio} · </span> : null}
                {g.nombre}
              </span>
            ))}
          </div>
        )}
        {fase === "ganador" ? (
          <div className="mx-auto grid max-w-3xl gap-3 sm:grid-cols-2">
            <button type="button" onClick={() => cerrar(true, false)} className="touch-manipulation select-none rounded-full bg-[#5dff94] px-8 py-5 text-[clamp(1.1rem,2.2vw,1.6rem)] font-extrabold text-[#04130a] transition active:scale-95">
              ✓ Está presente
            </button>
            <button type="button" onClick={() => cerrar(false, true)} className="touch-manipulation select-none rounded-full border-2 border-white/30 bg-white/5 px-8 py-5 text-[clamp(1.1rem,2.2vw,1.6rem)] font-bold text-white transition active:scale-95">
              ✗ No está, sortear otra
            </button>
          </div>
        ) : (
          <div className="mx-auto max-w-xl">
            <button
              type="button"
              onClick={sortear}
              disabled={fase === "girando" || disponibles.length === 0}
              className="so-anim w-full touch-manipulation select-none rounded-full bg-[#5dff94] px-8 py-6 text-[clamp(1.4rem,3vw,2.2rem)] font-extrabold tracking-tight text-[#04130a] transition active:scale-95 disabled:opacity-40"
              style={{ animation: fase === "listo" && disponibles.length > 0 ? "so-pulso 2.2s ease-in-out infinite" : undefined }}
            >
              {fase === "girando" ? "Sorteando…" : "SORTEAR"}
            </button>
            <p className="mt-2 text-center text-[12px] text-white/35">Atajos: Espacio para sortear · P presente · N no está</p>
          </div>
        )}
      </footer>

      {/* Historial y participantes */}
      {cajon && (
        <div className="absolute inset-0 z-20 flex justify-end bg-black/60" onClick={() => setCajon(false)}>
          <aside className="h-full w-full max-w-md overflow-y-auto border-l border-white/10 bg-[#08140d] p-5" onClick={(e) => e.stopPropagation()}>
            <div className="mb-4 flex items-center justify-between">
              <p className="text-lg font-bold">Sorteados ({historial.length})</p>
              <button type="button" onClick={() => setCajon(false)} className={`${chip} bg-white/10`}>Cerrar</button>
            </div>
            {historial.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-white/20 p-4 text-[14px] text-white/55">Todavía no se sorteó a nadie. Nadie se repite: quien ya salió no vuelve a entrar al sorteo.</p>
            ) : (
              <ul className="divide-y divide-white/10 overflow-hidden rounded-2xl border border-white/10">
                {historial.map((r, i) => (
                  <li key={r.id + i} className="flex items-center justify-between gap-3 px-4 py-3">
                    <div className="min-w-0">
                      <p className="truncate text-[15px] font-semibold">{r.nombre}</p>
                      <p className="text-[12px] text-white/50">Grupo {r.grupo}{r.premio ? ` · ${r.premio}` : ""}</p>
                    </div>
                    <span className={`shrink-0 rounded-full px-3 py-1 text-[12px] font-semibold ${r.presente ? "bg-[#5dff94] text-[#04130a]" : "bg-white/10 text-white/60"}`}>{r.presente ? "Ganó" : "No estaba"}</span>
                  </li>
                ))}
              </ul>
            )}
            <div className="mt-4 flex flex-wrap gap-2">
              <button type="button" onClick={() => setVerLista((v) => !v)} className={`${chip} bg-white/10`}>{verLista ? "Ocultar participantes" : `Ver participantes (${delGrupo.length})`}</button>
              {historial.length > 0 &&
                (confirmarBorrar ? (
                  <>
                    <button type="button" onClick={reiniciar} className={`${chip} bg-[#ff5a5f] text-white`}>Sí, borrar todo</button>
                    <button type="button" onClick={() => setConfirmarBorrar(false)} className={`${chip} bg-white/10`}>Cancelar</button>
                  </>
                ) : (
                  <button type="button" onClick={() => setConfirmarBorrar(true)} className={`${chip} border border-white/20 text-white/70`}>Empezar de cero</button>
                ))}
            </div>
            {verLista && (
              <ul className="mt-4 grid gap-y-1 text-[14px]">
                {delGrupo.map((p) => (
                  <li key={p.id} className={sacados.includes(p.id) ? "text-white/30 line-through" : "text-white/80"}>{bonito(p.nombre)}</li>
                ))}
              </ul>
            )}
          </aside>
        </div>
      )}
    </div>
  );
}
