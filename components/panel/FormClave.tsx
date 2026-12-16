"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { Campo, claseCampo, clasePrimario } from "@/components/panel/ui";

const MINIMO = 12;

// Define (o cambia) la contraseña de la persona que ya está dentro del panel. Después puede entrar
// desde /equipo con "Entrar con contraseña", sin esperar el email con el enlace.
export default function FormClave() {
  const [clave, setClave] = useState("");
  const [repetir, setRepetir] = useState("");
  const [estado, setEstado] = useState<"idle" | "guardando" | "listo">("idle");
  const [error, setError] = useState<string | null>(null);

  async function guardar(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (clave.length < MINIMO) return setError(`Usá al menos ${MINIMO} caracteres.`);
    if (clave !== repetir) return setError("Las dos contraseñas no coinciden.");
    setEstado("guardando");
    const supabase = createClient();
    const { error: err } = await supabase.auth.updateUser({ password: clave });
    if (err) {
      setEstado("idle");
      return setError(err.message.includes("different") ? "Esa contraseña es igual a la anterior. Elegí otra." : "No se pudo guardar la contraseña. Probá con otra, más larga o menos común.");
    }
    setClave("");
    setRepetir("");
    setEstado("listo");
  }

  return (
    <form onSubmit={guardar} className="max-w-md space-y-4">
      <Campo etiqueta="Nueva contraseña" ayuda={`Mínimo ${MINIMO} caracteres. Mejor una frase larga que no uses en otro lugar.`}>
        <input type="password" required minLength={MINIMO} autoComplete="new-password" value={clave} onChange={(e) => setClave(e.target.value)} className={claseCampo} />
      </Campo>
      <Campo etiqueta="Repetir la contraseña">
        <input type="password" required minLength={MINIMO} autoComplete="new-password" value={repetir} onChange={(e) => setRepetir(e.target.value)} className={claseCampo} />
      </Campo>
      <button disabled={estado === "guardando"} className={`${clasePrimario} disabled:opacity-50`}>
        {estado === "guardando" ? "Guardando..." : "Guardar contraseña"}
      </button>
      {error && <p className="text-[13px] text-panel-accent">{error}</p>}
      {estado === "listo" && (
        <p className="text-[13px] text-panel-ok">Listo. Desde ahora podés entrar en /equipo con “Entrar con contraseña”. El enlace por email también sigue funcionando.</p>
      )}
    </form>
  );
}
