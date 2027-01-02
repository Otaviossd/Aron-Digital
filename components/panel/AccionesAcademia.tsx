"use client";

import { useState, useTransition } from "react";
import {
  cambiarActivoGrupoRapido,
  cambiarActivoRapido,
  crearGruposRapido,
  desmarcarPagoRapido,
  generarCobrosRapido,
  moverAlumnoGrupo,
  moverGrupoCompleto,
  marcarRevisarInscripcion,
  borrarInscripcionRechazada,
  registrarPagoRapido,
} from "@/app/panel/acciones";
import { accionEnCurso, avisar } from "./Navegacion";
import Icono from "./Icono";
import { claseAccionGris, claseAccionOk, claseContorno } from "./ui";

// Botones del panel de la academia que responden al instante: cambian en pantalla apenas se tocan
// (sin esperar al servidor) y, si algo falla, vuelven atrás y avisan.

type Resultado = { ok: boolean; mensaje: string };
const fmtGs = (n: number) => `Gs ${Math.round(n).toLocaleString("es-PY").replace(/,/g, ".")}`;
const soloNumero = (v: string) => Number(v.replace(/[^\d]/g, "") || "0");

function useAccion() {
  const [ocupado, empezar] = useTransition();
  const correr = (fn: () => Promise<Resultado>, alFallar?: () => void, avisarOk = true) => {
    accionEnCurso(1);
    empezar(async () => {
      try {
        const r = await fn();
        if (!r.ok) {
          alFallar?.();
          avisar(r.mensaje, true);
        } else if (avisarOk) avisar(r.mensaje);
      } catch {
        alFallar?.();
        avisar("No se pudo guardar. Revisá la conexión y probá de nuevo.", true);
      } finally {
        accionEnCurso(-1);
      }
    });
  };
  return { ocupado, correr };
}

const claseSelectChico =
  "h-9 sm:h-7 max-w-[190px] rounded-full border border-panel-line-strong bg-panel-card px-2 text-[12px] text-panel-ink outline-none transition focus:border-panel-accent disabled:opacity-60";

// ------------------------------------------------------------- alumnos

export function SelectGrupo({ alumnoId, actual, grupos }: { alumnoId: string; actual: string | null; grupos: { id: string; nome: string; cuenta?: number }[] }) {
  const [valor, setValor] = useState(actual ?? "");
  const { ocupado, correr } = useAccion();
  return (
    <span className="inline-flex items-center gap-1.5">
      <select
        aria-label="Grupo del alumno"
        value={valor}
        disabled={ocupado}
        onChange={(e) => {
          const nuevo = e.target.value;
          const antes = valor;
          setValor(nuevo);
          correr(() => moverAlumnoGrupo(alumnoId, nuevo || null), () => setValor(antes));
        }}
        className={claseSelectChico}
      >
        <option value="">Sin grupo</option>
        {grupos.map((g) => (
          <option key={g.id} value={g.id}>
            {g.nome}
            {g.cuenta !== undefined ? ` (${g.cuenta})` : ""}
          </option>
        ))}
      </select>
      {ocupado && <span className="text-[11px] text-panel-faint">guardando…</span>}
    </span>
  );
}

export function BotonActivo({ id, activo }: { id: string; activo: boolean }) {
  const [on, setOn] = useState(activo);
  const { ocupado, correr } = useAccion();
  return (
    <button
      type="button"
      disabled={ocupado}
      onClick={() => {
        const nuevo = !on;
        setOn(nuevo);
        correr(() => cambiarActivoRapido(id, nuevo), () => setOn(!nuevo));
      }}
      className={`${claseAccionGris} disabled:cursor-wait disabled:opacity-60`}
      title={on ? "Desactivar (deja de generar cobros)" : "Activar"}
    >
      <Icono n="apagar" className="h-3.5 w-3.5" /> {on ? "Desactivar" : "Activar"}
    </button>
  );
}

// ------------------------------------------------------------- pagos

const METODOS = ["Alias", "Transferencia", "Efectivo", "Tarjeta", "Otro"];

// Estado del cobro + registrar pago (seña o resto). Si ya pagó todo, permite deshacerlo.
export function PagoCobro({ cobroId, valor, pagado, compacto }: { cobroId: string; valor: number; pagado: number; compacto?: boolean }) {
  const [pag, setPag] = useState(pagado);
  const falta = Math.max(0, valor - pag);
  const [monto, setMonto] = useState(String(falta));
  const [metodo, setMetodo] = useState("Alias");
  const { ocupado, correr } = useAccion();

  const registrar = (cuanto: number) => {
    if (!cuanto || cuanto <= 0) return avisar("Poné cuánto pagó.", true);
    const antes = pag;
    const nuevo = Math.min(valor, antes + cuanto);
    setPag(nuevo);
    setMonto(String(Math.max(0, valor - nuevo)));
    correr(() => registrarPagoRapido(cobroId, cuanto, metodo, "sumar"), () => {
      setPag(antes);
      setMonto(String(valor - antes));
    });
  };

  if (falta === 0) {
    return (
      <div className="flex items-center justify-end gap-1.5">
        <span className="inline-flex items-center gap-1 text-[12px] font-medium text-panel-ok">
          <Icono n="check" className="h-3.5 w-3.5" /> Pagó todo
        </span>
        <button
          type="button"
          disabled={ocupado}
          onClick={() => {
            const antes = pag;
            setPag(0);
            setMonto(String(valor));
            correr(() => desmarcarPagoRapido(cobroId), () => setPag(antes));
          }}
          className={`${claseAccionGris} disabled:opacity-60`}
          title="Borrar el pago (vuelve a pendiente)"
        >
          Deshacer
        </button>
      </div>
    );
  }

  return (
    <form
      className={`flex flex-wrap items-center gap-1.5 ${compacto ? "justify-end" : ""}`}
      onSubmit={(e) => {
        e.preventDefault();
        registrar(soloNumero(monto));
      }}
    >
      <label className="relative">
        <span className="sr-only">Monto que pagó</span>
        <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-[11px] text-panel-faint">Gs</span>
        <input
          inputMode="numeric"
          value={monto ? Number(soloNumero(monto)).toLocaleString("es-PY").replace(/,/g, ".") : ""}
          onChange={(e) => setMonto(e.target.value)}
          onFocus={(e) => e.target.select()}
          className="h-9 w-[112px] rounded-full border border-panel-line-strong bg-panel-card pl-7 pr-2 text-right text-[12px] tabular-nums text-panel-ink outline-none focus:border-panel-accent sm:h-7"
        />
      </label>
      <select aria-label="Método de pago" value={metodo} onChange={(e) => setMetodo(e.target.value)} className={`${claseSelectChico} max-w-[110px]`}>
        {METODOS.map((m) => (
          <option key={m}>{m}</option>
        ))}
      </select>
      <button type="submit" disabled={ocupado} className={`${claseAccionOk} disabled:opacity-60`}>
        <Icono n="check" className="h-3.5 w-3.5" /> {soloNumero(monto) >= falta ? "Pagó" : "Registrar seña"}
      </button>
    </form>
  );
}

// Corrige cuánto pagó en total (por ejemplo, al revisar el comprobante de una inscripción: mandó solo Gs 100.000).
export function EditarPagado({ cobroId, valor, pagado }: { cobroId: string; valor: number; pagado: number }) {
  const [pag, setPag] = useState(pagado);
  const [abierto, setAbierto] = useState(false);
  const [monto, setMonto] = useState(String(pagado));
  const { ocupado, correr } = useAccion();
  const falta = Math.max(0, valor - pag);
  return (
    <div className="flex flex-col items-start gap-1.5 sm:items-end">
      <p className="text-[13px]">
        Pagó <strong className="font-semibold tabular-nums">{fmtGs(pag)}</strong> de <span className="tabular-nums">{fmtGs(valor)}</span>
        {falta > 0 ? (
          <span className="ml-1.5 rounded-full bg-panel-warn-soft px-2 py-0.5 text-[11.5px] font-medium text-panel-warn">Falta {fmtGs(falta)}</span>
        ) : (
          <span className="ml-1.5 rounded-full bg-panel-ok-soft px-2 py-0.5 text-[11.5px] font-medium text-panel-ok">Completo</span>
        )}
      </p>
      {abierto ? (
        <form
          className="flex items-center gap-1.5"
          onSubmit={(e) => {
            e.preventDefault();
            const n = Math.min(valor, soloNumero(monto));
            const antes = pag;
            setPag(n);
            setAbierto(false);
            correr(() => registrarPagoRapido(cobroId, n, "Alias", "reemplazar"), () => setPag(antes));
          }}
        >
          <input
            autoFocus
            inputMode="numeric"
            aria-label="Total que pagó"
            value={monto ? Number(soloNumero(monto)).toLocaleString("es-PY").replace(/,/g, ".") : ""}
            onChange={(e) => setMonto(e.target.value)}
            onFocus={(e) => e.target.select()}
            className="h-9 w-[120px] rounded-full border border-panel-line-strong bg-panel-card px-3 text-right text-[12.5px] tabular-nums outline-none focus:border-panel-accent sm:h-8"
          />
          <button type="submit" disabled={ocupado} className={claseAccionOk}>
            Guardar
          </button>
          <button type="button" onClick={() => setAbierto(false)} className={claseAccionGris}>
            Cancelar
          </button>
        </form>
      ) : (
        <button
          type="button"
          onClick={() => {
            setMonto(String(pag));
            setAbierto(true);
          }}
          className={claseAccionGris}
        >
          Cambiar cuánto pagó
        </button>
      )}
      {ocupado && <span className="text-[11px] text-panel-faint">guardando…</span>}
    </div>
  );
}

export function BotonGenerarCobros({ etiqueta }: { etiqueta: string }) {
  const { ocupado, correr } = useAccion();
  return (
    <button type="button" disabled={ocupado} onClick={() => correr(generarCobrosRapido)} className={`${claseContorno} disabled:cursor-wait disabled:opacity-60`} title="Crea el cobro de este mes para cada alumno activo que todavía no lo tiene">
      <Icono n="mas" className="h-4 w-4" /> {ocupado ? "Generando…" : etiqueta}
    </button>
  );
}

// ------------------------------------------------------------- grupos

export function BotonCrearGrupos() {
  const { ocupado, correr } = useAccion();
  return (
    <button type="button" disabled={ocupado} onClick={() => correr(crearGruposRapido)} className={`${claseContorno} disabled:cursor-wait disabled:opacity-60`}>
      {ocupado ? "Creando…" : "Crear todos los grupos"}
    </button>
  );
}

export function BotonActivoGrupo({ id, activo }: { id: string; activo: boolean }) {
  const [on, setOn] = useState(activo);
  const { ocupado, correr } = useAccion();
  return (
    <button
      type="button"
      disabled={ocupado}
      onClick={() => {
        const nuevo = !on;
        setOn(nuevo);
        correr(() => cambiarActivoGrupoRapido(id, nuevo), () => setOn(!nuevo));
      }}
      className={`${claseAccionGris} disabled:opacity-60`}
      title={on ? "Desactivar grupo" : "Activar grupo"}
      aria-label={on ? "Desactivar grupo" : "Activar grupo"}
    >
      <Icono n="apagar" className="h-3.5 w-3.5" /> {on ? "" : "Activar"}
    </button>
  );
}

// Pasa todos los alumnos de este grupo a otro (para juntar grupos chicos).
export function MoverGrupo({ origenId, cuenta, grupos }: { origenId: string; cuenta: number; grupos: { id: string; nome: string; cuenta: number }[] }) {
  const [abierto, setAbierto] = useState(false);
  const [destino, setDestino] = useState("");
  const { ocupado, correr } = useAccion();
  if (cuenta === 0) return null;
  if (!abierto) {
    return (
      <button type="button" onClick={() => setAbierto(true)} className={claseAccionGris} title="Pasar todos los alumnos de este grupo a otro">
        <Icono n="alumnos" className="h-3.5 w-3.5" /> Mover {cuenta}
      </button>
    );
  }
  return (
    <span className="inline-flex flex-wrap items-center justify-end gap-1.5">
      <select aria-label="Grupo de destino" value={destino} onChange={(e) => setDestino(e.target.value)} className={claseSelectChico} autoFocus>
        <option value="">¿A qué grupo?</option>
        {grupos
          .filter((g) => g.id !== origenId)
          .map((g) => (
            <option key={g.id} value={g.id}>
              {g.nome} ({g.cuenta})
            </option>
          ))}
      </select>
      <button
        type="button"
        disabled={!destino || ocupado}
        onClick={() => correr(() => moverGrupoCompleto(origenId, destino))}
        className={`${claseAccionOk} disabled:opacity-50`}
      >
        {ocupado ? "Moviendo…" : `Mover ${cuenta}`}
      </button>
      <button type="button" onClick={() => setAbierto(false)} className={claseAccionGris}>
        Cancelar
      </button>
    </span>
  );
}

// "Revisar": para comprobantes que no se entienden. Queda marcada hasta que confirmes con el alumno.
export function BotonRevisar({ id, revisar }: { id: string; revisar: boolean }) {
  const [on, setOn] = useState(revisar);
  const { ocupado, correr } = useAccion();
  return (
    <button
      type="button"
      disabled={ocupado}
      onClick={() => {
        const nuevo = !on;
        setOn(nuevo);
        correr(() => marcarRevisarInscripcion(id, nuevo), () => setOn(!nuevo));
      }}
      className={on ? `${claseAccionOk} disabled:opacity-60` : `${claseAccionGris} disabled:opacity-60`}
    >
      {on ? "✓ Ya lo revisé" : "Marcar para revisar"}
    </button>
  );
}

// Borrar una inscripción rechazada: primer toque pide confirmación, el segundo la borra.
export function BotonBorrarRechazada({ id }: { id: string }) {
  const [confirmar, setConfirmar] = useState(false);
  const [oculta, setOculta] = useState(false);
  const { ocupado, correr } = useAccion();
  if (oculta) return null;
  if (!confirmar)
    return (
      <button type="button" onClick={() => setConfirmar(true)} className={`${claseAccionGris} text-red-600`}>
        Borrar
      </button>
    );
  return (
    <span className="inline-flex items-center gap-2">
      <button
        type="button"
        disabled={ocupado}
        onClick={() => {
          setOculta(true);
          correr(() => borrarInscripcionRechazada(id), () => setOculta(false));
        }}
        className="inline-flex h-9 items-center rounded-full bg-red-600 px-3 text-[12.5px] font-semibold text-white active:scale-95 disabled:opacity-60 sm:h-8"
      >
        Sí, borrar para siempre
      </button>
      <button type="button" onClick={() => setConfirmar(false)} className={claseAccionGris}>
        Cancelar
      </button>
    </span>
  );
}
