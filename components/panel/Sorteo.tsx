"use client";

import { useEffect, useMemo, useRef, useState } from "react";

export type Participante = { id: string; nombre: string; grupo: number };
type Registro = { id: string; nombre: string; grupo: number; premio: string; presente: boolean };
type Vista = "1" | "2" | "3" | "todos";

const LLAVE = "sorteo-clase-gratis-v1";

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
  const [sacados, setSacados] = useState<string[]>([]);
  const [historial, setHistorial] = useState<Registro[]>([]);
  const [fase, setFase] = useState<"listo" | "girando" | "ganador">("listo");
  const [mostrado, setMostrado] = useState("");
  const [ganador, setGanador] = useState<Participante | null>(null);
  const [verLista, setVerLista] = useState(false);
  const [confirmarBorrar, setConfirmarBorrar] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // El historial queda guardado en este navegador: si se recarga la página, no se repite a nadie.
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

  const delGrupo = useMemo(() => participantes.filter((p) => vista === "todos" || p.grupo === Number(vista)), [participantes, vista]);
  const disponibles = useMemo(() => delGrupo.filter((p) => !sacados.includes(p.id)), [delGrupo, sacados]);
  const cuenta = (g: number) => participantes.filter((p) => p.grupo === g).length;

  function sortear() {
    if (fase === "girando" || disponibles.length === 0) return;
    const elegido = disponibles[alAzar(disponibles.length)];
    setGanador(null);
    setFase("girando");
    // Pasan nombres cada vez más lento hasta frenar en el ganador.
    let paso = 0;
    const total = 26;
    const girar = () => {
      paso++;
      if (paso >= total) {
        setMostrado(bonito(elegido.nombre));
        setGanador(elegido);
        const s = [...sacados, elegido.id];
        setSacados(s);
        guardar(s, historial);
        setFase("ganador");
        return;
      }
      setMostrado(bonito(delGrupo[alAzar(delGrupo.length)].nombre));
      timer.current = setTimeout(girar, 55 + paso * paso * 0.45);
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
    setFase("listo");
    if (otra) setTimeout(sortear, 60);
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

  const boton = "touch-manipulation select-none rounded-2xl text-center font-semibold transition active:scale-[0.97] disabled:opacity-40";

  return (
    <div className="mx-auto max-w-3xl">
      {/* 1. Grupo */}
      <p className="mb-2 text-[13px] font-semibold text-panel-muted">1. Elegí el grupo</p>
      <div className="mb-5 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {(["1", "2", "3", "todos"] as Vista[]).map((v) => {
          const activo = vista === v;
          const n = v === "todos" ? participantes.length : cuenta(Number(v));
          return (
            <button
              key={v}
              type="button"
              disabled={fase === "girando"}
              onClick={() => setVista(v)}
              className={`${boton} px-3 py-4 text-[15px] ${activo ? "bg-panel-accent text-white shadow-[0_2px_10px_rgba(229,56,59,0.3)]" : "border border-panel-line-strong bg-panel-card text-panel-ink"}`}
            >
              {v === "todos" ? "Todos" : `Grupo ${v}`}
              <span className={`mt-0.5 block text-[12px] font-normal ${activo ? "text-white/85" : "text-panel-muted"}`}>{n} inscritos</span>
            </button>
          );
        })}
      </div>

      {/* 2. Premio (opcional) */}
      <p className="mb-2 text-[13px] font-semibold text-panel-muted">2. ¿Qué se sortea? (opcional)</p>
      <input
        value={premio}
        onChange={(e) => setPremio(e.target.value)}
        placeholder="Ej: Máquina Viggo"
        className="mb-5 h-12 w-full rounded-2xl border border-panel-line-strong bg-panel-card px-4 text-[16px] outline-none focus:border-panel-accent"
      />

      {/* Escenario */}
      <div className="mb-3 flex min-h-[260px] flex-col items-center justify-center rounded-3xl border border-panel-line bg-panel-card px-4 py-8 text-center">
        {fase === "listo" && (
          <>
            <p className="text-[15px] text-panel-muted">Quedan <strong className="text-panel-ink">{disponibles.length}</strong> personas para sortear{vista === "todos" ? "" : ` en el grupo ${vista}`}</p>
            {disponibles.length === 0 && <p className="mt-2 text-[14px] font-medium text-panel-warn">No queda nadie sin sortear en este grupo.</p>}
          </>
        )}
        {fase !== "listo" && (
          <>
            {premio.trim() && <p className="mb-2 text-[14px] font-medium text-panel-muted">{premio.trim()}</p>}
            <p className={`break-words text-[clamp(1.8rem,8vw,3.4rem)] font-bold leading-tight tracking-tight ${fase === "ganador" ? "text-panel-accent" : "text-panel-ink/60"}`}>{mostrado}</p>
            {fase === "girando" && <p className="mt-3 text-[14px] text-panel-muted">Sorteando…</p>}
            {fase === "ganador" && ganador && <p className="mt-3 text-[14px] text-panel-muted">Grupo {ganador.grupo} · ¿Está presente?</p>}
          </>
        )}
      </div>

      {/* Botones */}
      {fase === "ganador" ? (
        <div className="grid gap-3 sm:grid-cols-2">
          <button type="button" onClick={() => cerrar(true, false)} className={`${boton} bg-panel-ok py-5 text-[17px] text-white`}>
            ✓ Está presente
          </button>
          <button type="button" onClick={() => cerrar(false, true)} className={`${boton} border-2 border-panel-accent py-5 text-[17px] text-panel-accent`}>
            ✗ No está, sortear otra
          </button>
        </div>
      ) : (
        <button type="button" onClick={sortear} disabled={fase === "girando" || disponibles.length === 0} className={`${boton} w-full bg-panel-accent py-6 text-[20px] text-white shadow-[0_4px_16px_rgba(229,56,59,0.35)]`}>
          {fase === "girando" ? "Sorteando…" : "🎲 Sortear"}
        </button>
      )}

      {/* Historial */}
      <div className="mt-8">
        <div className="mb-2 flex items-center justify-between">
          <p className="text-[14px] font-semibold">Sorteados ({historial.length})</p>
          {historial.length > 0 &&
            (confirmarBorrar ? (
              <span className="flex gap-2">
                <button type="button" onClick={reiniciar} className="touch-manipulation rounded-full bg-panel-accent px-4 py-2 text-[13px] font-medium text-white">Sí, borrar todo</button>
                <button type="button" onClick={() => setConfirmarBorrar(false)} className="touch-manipulation rounded-full border border-panel-line-strong px-4 py-2 text-[13px] font-medium">Cancelar</button>
              </span>
            ) : (
              <button type="button" onClick={() => setConfirmarBorrar(true)} className="touch-manipulation rounded-full border border-panel-line-strong px-4 py-2 text-[13px] font-medium text-panel-muted">Empezar de cero</button>
            ))}
        </div>
        {historial.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-panel-line-strong p-4 text-[14px] text-panel-muted">Todavía no se sorteó a nadie. Nadie se repite: quien ya salió no vuelve a entrar al sorteo.</p>
        ) : (
          <ul className="divide-y divide-panel-line overflow-hidden rounded-2xl border border-panel-line bg-panel-card">
            {historial.map((r, i) => (
              <li key={r.id + i} className="flex items-center justify-between gap-3 px-4 py-3">
                <div className="min-w-0">
                  <p className="truncate text-[15px] font-semibold">{r.nombre}</p>
                  <p className="text-[12px] text-panel-muted">Grupo {r.grupo}{r.premio ? ` · ${r.premio}` : ""}</p>
                </div>
                <span className={`shrink-0 rounded-full px-3 py-1 text-[12px] font-semibold ${r.presente ? "bg-panel-ok-soft text-panel-ok" : "bg-panel-line text-panel-muted"}`}>{r.presente ? "Ganó" : "No estaba"}</span>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Lista de participantes */}
      <div className="mt-6">
        <button type="button" onClick={() => setVerLista((v) => !v)} className="touch-manipulation rounded-full border border-panel-line-strong px-4 py-2.5 text-[13px] font-medium">
          {verLista ? "Ocultar participantes" : `Ver participantes (${delGrupo.length})`}
        </button>
        {verLista && (
          <ul className="mt-3 grid gap-x-6 gap-y-1 text-[14px] sm:grid-cols-2">
            {delGrupo.map((p) => (
              <li key={p.id} className={sacados.includes(p.id) ? "text-panel-faint line-through" : ""}>{bonito(p.nombre)}</li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
