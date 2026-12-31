// Turmas de la academia presencial: se definen en un solo lugar para que la página de
// inscripción, la API y el panel hablen de lo mismo. Para cambiar precios, horarios o cupos,
// editá solo este archivo.

export type Nivel = "iniciante" | "avanzado" | "educador";

export const MATRICULA_GS = 150000;
// La matrícula es gratis para quien está presente en la clase hasta el 11/01/2027. Pasada esa fecha se cobra.
export const MATRICULA_GRATIS_HASTA = "2027-01-11T23:59:59-03:00";
export const matriculaGratis = (ahora: Date = new Date()) => ahora.getTime() <= new Date(MATRICULA_GRATIS_HASTA).getTime();
export const matriculaDe = (ahora: Date = new Date()) => (matriculaGratis(ahora) ? 0 : MATRICULA_GS);

export const NIVELES: Record<
  Nivel,
  { nombre: string; titulo: string; para: string; aprenderas: string[]; mensualidad: number; cupos: number }
> = {
  iniciante: {
    nombre: "Iniciante",
    titulo: "Barbería desde cero",
    para: "Para quien recién empieza y quiere una base real.",
    aprenderas: [
      "Herramientas, postura y manejo de la máquina y la tijera",
      "Fundamentos de la barbería, paso a paso",
      "Tus primeros cortes, con práctica en la academia",
      "Cómo trabajar con clientes de verdad",
    ],
    mensualidad: 300000,
    cupos: 20,
  },
  avanzado: {
    nombre: "Avanzado",
    titulo: "Subí de nivel",
    para: "Para barberos que ya cortan y quieren verse más profesionales y cobrar más.",
    aprenderas: [
      "Cortes avanzados y exclusivos de Aaron",
      "Degradados y acabados más limpios y rápidos",
      "Cómo mejorar tu precisión y tu estilo",
      "Cómo posicionarte y cobrar más por tu trabajo",
    ],
    mensualidad: 350000,
    cupos: 10,
  },
  educador: {
    nombre: "The Barber Legacy",
    titulo: "The Barber Legacy",
    para: "Para barberos avanzados que quieren cortar mejor, enseñar y convertirse en educadores. Solo 10 lugares.",
    aprenderas: [
      "Cortar mejor, con la técnica de Aaron",
      "Cómo enseñar: estructura de clase y cómo explicar un corte",
      "Cómo convertirte en profesor y armar tus propios cursos",
      "Mentoría directa en un grupo reducido de 10 personas",
    ],
    mensualidad: 400000,
    cupos: 10,
  },
};

export const DIAS = [
  { k: "lun", nombre: "Lunes" },
  { k: "mar", nombre: "Martes" },
  { k: "mie", nombre: "Miércoles" },
  { k: "jue", nombre: "Jueves" },
  { k: "vie", nombre: "Viernes" },
  { k: "sab", nombre: "Sábado" },
  { k: "dom", nombre: "Domingo" },
] as const;

export const HORAS = ["10:00", "13:00", "18:00"] as const;

export type Turma = {
  key: string;
  dia: string;
  hora: string;
  nivel: Nivel;
  mensualidad: number;
  cupos: number;
  label: string;
};

function nivelDe(dia: string, hora: string): Nivel {
  if (dia === "lun" && hora === "10:00") return "educador";
  if (dia === "lun" && (hora === "13:00" || hora === "18:00")) return "avanzado";
  if (dia === "mar" && hora === "10:00") return "avanzado";
  return "iniciante";
}

const armar = (d: { k: string; nombre: string }, hora: string, nivel: Nivel, sufijo = ""): Turma => {
  const n = NIVELES[nivel];
  return {
    key: `${d.k}-${hora.slice(0, 2)}${sufijo}`,
    dia: d.nombre,
    hora,
    nivel,
    mensualidad: n.mensualidad,
    cupos: n.cupos,
    label: `${n.nombre} · ${d.nombre} ${hora} hs`,
  };
};

// Turnos de Avanzado extra, a la misma hora que un turno de Iniciante (duplicados a propósito, para vender más
// lugares; después se reorganizan). Martes y miércoles a las 13:00 y 18:00, 10 lugares cada uno.
const AVANZADO_EXTRA: [string, string][] = [
  ["mar", "13:00"],
  ["mar", "18:00"],
  ["mie", "13:00"],
  ["mie", "18:00"],
];

export const TURMAS: Turma[] = [
  ...DIAS.flatMap((d) => HORAS.map((hora) => armar(d, hora, nivelDe(d.k, hora)))),
  ...AVANZADO_EXTRA.map(([dk, hora]) => armar(DIAS.find((d) => d.k === dk)!, hora, "avanzado", "-av")),
];

export const turmaPorKey = (key: string) => TURMAS.find((t) => t.key === key) ?? null;

export const fmtGs = (n: number) => `Gs ${n.toLocaleString("es-PY").replace(/,/g, ".")}`;

// Salones: cada salón tiene 10 lugares y su propio profesor. Los turnos de 20 personas (iniciante) se
// reparten solos en dos salones por orden de inscripción: las primeras 10 al Salón 1 y las siguientes 10 al Salón 2.
// Los turnos de 10 (avanzado y The Barber Legacy) tienen un solo salón. El alumno no ve nada de esto.
export const CUPOS_SALON = 10;
export const salonesDe = (cupos: number) => Math.max(1, Math.ceil(cupos / CUPOS_SALON));
export const salonPorOrden = (posicion: number) => Math.floor(posicion / CUPOS_SALON) + 1; // posicion empieza en 0
export const labelSalon = (labelTurma: string, salon: number, cupos: number) => (salonesDe(cupos) > 1 ? `${labelTurma} · Salón ${salon}` : labelTurma);

// Las clases de 2027 arrancan la semana del lunes 11 de enero. Cada turma empieza el día que le toca de esa semana.
export const INICIO_CLASES = { dia: 11, mes: "enero", anio: 2027 };
export const primeraClase = (t: Turma) => {
  const i = DIAS.findIndex((d) => d.nombre === t.dia);
  const n = INICIO_CLASES.dia + Math.max(0, i);
  return { dia: t.dia, n, texto: `${t.dia} ${n} de ${INICIO_CLASES.mes}` };
};

// Fecha (AAAA-MM-DD) de la primera clase de una turma: el primer día de la semana de esa turma a partir del
// inicio de clases (11/01/2027) o de hoy, lo que sea más tarde. Sirve para el vencimiento: el alumno paga
// todos los meses el mismo día de su primera clase.
export function fechaPrimeraClase(t: Turma, hoyISO: string): string {
  const inicio = `${INICIO_CLASES.anio}-01-${String(INICIO_CLASES.dia).padStart(2, "0")}`;
  const base = hoyISO > inicio ? hoyISO : inicio;
  const objetivo = (DIAS.findIndex((d) => d.nombre === t.dia) + 1) % 7; // lunes=1 … domingo=0, como getUTCDay
  const f = new Date(`${base}T12:00:00Z`);
  for (let i = 0; i < 7 && f.getUTCDay() !== objetivo; i++) f.setUTCDate(f.getUTCDate() + 1);
  return f.toISOString().slice(0, 10);
}
