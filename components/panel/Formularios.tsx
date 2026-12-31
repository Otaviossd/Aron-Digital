import { guardarAlumno, guardarGrupo } from "@/app/panel/acciones";
import { ORIGENES } from "@/lib/panel";
import { Campo, claseCampo, clasePrimario } from "./ui";
import BotonEnviar from "./BotonEnviar";
import Icono from "./Icono";

export type AlumnoForm = {
  id: string;
  name: string;
  phone: string | null;
  email: string | null;
  plan_valor: number;
  dia_vencimento: number;
  inicio?: string | null;
  activo: boolean;
  notes: string | null;
  turma_id: string | null;
  origen: string | null;
};
export type GrupoForm = { id: string; nome: string; data_inicio: string | null; horario: string | null; activo: boolean; notes: string | null };

export function FormAlumno({
  alumno,
  grupos,
  volver,
  prefill,
}: {
  alumno?: AlumnoForm;
  grupos: { id: string; nome: string; activo: boolean }[];
  volver: string;
  prefill?: { nombre?: string; tel?: string; email?: string; origen?: string; grupo?: string };
}) {
  return (
    <form action={guardarAlumno} className="space-y-4">
      <input type="hidden" name="volver" value={volver} />
      {alumno && <input type="hidden" name="id" value={alumno.id} />}

      <Campo etiqueta="Nombre y apellido">
        <input name="name" required autoFocus defaultValue={alumno?.name ?? prefill?.nombre} className={claseCampo} />
      </Campo>

      <div className="grid gap-4 sm:grid-cols-2">
        <Campo etiqueta="WhatsApp" ayuda="Con código de país: +595...">
          <input name="phone" type="tel" placeholder="+595 981 234 567" defaultValue={alumno?.phone ?? prefill?.tel ?? ""} className={claseCampo} />
        </Campo>
        <Campo etiqueta="Email" ayuda="Para el recordatorio automático de pago">
          <input name="email" type="email" defaultValue={alumno?.email ?? prefill?.email ?? ""} className={claseCampo} />
        </Campo>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Campo etiqueta="Grupo">
          <select name="turma_id" defaultValue={alumno?.turma_id ?? prefill?.grupo ?? ""} className={claseCampo}>
            <option value="">Sin grupo</option>
            {grupos.map((g) => (
              <option key={g.id} value={g.id}>
                {g.nome}
                {!g.activo ? " (inactivo)" : ""}
              </option>
            ))}
          </select>
        </Campo>
        <Campo etiqueta="¿De dónde vino?">
          <select name="origen" defaultValue={alumno?.origen ?? prefill?.origen ?? ""} className={claseCampo}>
            <option value="">Sin dato</option>
            {ORIGENES.map((o) => (
              <option key={o} value={o}>
                {o}
              </option>
            ))}
          </select>
        </Campo>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Campo etiqueta="Cuota mensual (Gs.)">
          <input name="plan_valor" required inputMode="numeric" placeholder="300.000" defaultValue={alumno?.plan_valor} className={claseCampo} />
        </Campo>
        <Campo etiqueta="Primera clase" ayuda="Paga todos los meses ese mismo día">
          <input name="inicio" type="date" defaultValue={alumno?.inicio ?? ""} className={claseCampo} />
        </Campo>
      </div>

      <Campo etiqueta="Vence el día" ayuda="Del 1 al 28 de cada mes (normalmente, el mismo día de la primera clase)">
        <input name="dia_vencimento" type="number" min={1} max={28} defaultValue={alumno?.dia_vencimento ?? 10} className={claseCampo} />
      </Campo>

      <Campo etiqueta="Notas">
        <textarea name="notes" rows={3} defaultValue={alumno?.notes ?? ""} className={`${claseCampo} h-auto py-2.5`} placeholder="Beca, horario especial, lo que haga falta recordar" />
      </Campo>

      <label className="flex items-center gap-2.5 rounded-lg border border-panel-line bg-panel-surface px-3 py-2.5 text-[13px] text-panel-ink">
        <input type="checkbox" name="activo" defaultChecked={alumno?.activo ?? true} className="h-4 w-4 accent-[var(--panel-accent)]" />
        Alumno activo <span className="text-panel-faint">(se le generan cobros cada mes)</span>
      </label>

      <BotonEnviar className={`${clasePrimario} w-full`}>
        <Icono n="check" className="h-4 w-4" /> {alumno ? "Guardar cambios" : "Agregar alumno"}
      </BotonEnviar>
    </form>
  );
}

export function FormGrupo({ grupo, volver }: { grupo?: GrupoForm; volver: string }) {
  return (
    <form action={guardarGrupo} className="space-y-4">
      <input type="hidden" name="volver" value={volver} />
      {grupo && <input type="hidden" name="id" value={grupo.id} />}

      <Campo etiqueta="Nombre del grupo">
        <input name="nome" required autoFocus placeholder="Ej: Inicial · Enero 2027" defaultValue={grupo?.nome} className={claseCampo} />
      </Campo>
      <div className="grid gap-4 sm:grid-cols-2">
        <Campo etiqueta="Empieza el">
          <input name="data_inicio" type="date" defaultValue={grupo?.data_inicio ?? ""} className={claseCampo} />
        </Campo>
        <Campo etiqueta="Días y horario">
          <input name="horario" placeholder="Lun y Mié · 19 a 22 hs" defaultValue={grupo?.horario ?? ""} className={claseCampo} />
        </Campo>
      </div>
      <Campo etiqueta="Notas">
        <textarea name="notes" rows={3} defaultValue={grupo?.notes ?? ""} className={`${claseCampo} h-auto py-2.5`} placeholder="Nivel, instructor, sala..." />
      </Campo>
      <label className="flex items-center gap-2.5 rounded-lg border border-panel-line bg-panel-surface px-3 py-2.5 text-[13px] text-panel-ink">
        <input type="checkbox" name="activo" defaultChecked={grupo?.activo ?? true} className="h-4 w-4 accent-[var(--panel-accent)]" />
        Grupo activo
      </label>
      <BotonEnviar className={`${clasePrimario} w-full`}>
        <Icono n="check" className="h-4 w-4" /> {grupo ? "Guardar cambios" : "Crear grupo"}
      </BotonEnviar>
    </form>
  );
}
