import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { EVENTO } from "@/lib/config";
import { cargarExcluidos, enLista } from "@/lib/excluidos";
import { hoyPY, limpiarBusqueda, uno } from "@/lib/panel";

// Exporta a CSV (abre en Excel / Google Sheets) lo que se ve en el panel, con los mismos filtros.
// /panel/exportar?tipo=alumnos|cobros|inscritos&...filtros

const celda = (v: unknown) => {
  const t = v === null || v === undefined ? "" : String(v);
  return /[";\n\r]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
};

function csv(nombre: string, cabecera: string[], filas: unknown[][]) {
  // Separador ";" + BOM: Excel en español lo abre en columnas y con acentos bien.
  const cuerpo = "﻿" + [cabecera, ...filas].map((f) => f.map(celda).join(";")).join("\r\n");
  return new NextResponse(cuerpo, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="${nombre}-${hoyPY()}.csv"`,
      "cache-control": "no-store",
    },
  });
}

export async function GET(request: NextRequest) {
  const supabase = await createClient();
  const { data: ok } = await supabase.rpc("is_admin");
  if (ok !== true) return NextResponse.json({ error: "no autorizado" }, { status: 401 });

  const p = request.nextUrl.searchParams;
  const tipo = p.get("tipo");
  const q = limpiarBusqueda(p.get("q") ?? undefined);
  const grupo = p.get("grupo");
  const hoy = hoyPY();

  const { data: gruposD } = await supabase.from("academia_turmas").select("id, nome");
  const nombreGrupo = new Map(((gruposD ?? []) as { id: string; nome: string }[]).map((g) => [g.id, g.nome]));

  if (tipo === "alumnos") {
    let c = supabase.from("academia_alumnos").select("name, phone, email, turma_id, plan_valor, dia_vencimento, activo, origen, notes, created_at").order("name").limit(5000);
    const estado = p.get("estado") ?? "activos";
    if (estado === "activos") c = c.eq("activo", true);
    if (estado === "inactivos") c = c.eq("activo", false);
    if (grupo === "sin") c = c.is("turma_id", null);
    else if (grupo) c = c.eq("turma_id", grupo);
    if (p.get("origen")) c = c.eq("origen", p.get("origen")!);
    if (q) c = c.or(`name.ilike.%${q}%,phone.ilike.%${q}%,email.ilike.%${q}%`);
    const { data, error } = await c;
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return csv(
      "alumnos",
      ["Nombre", "WhatsApp", "Email", "Grupo", "Cuota (Gs.)", "Vence el día", "Estado", "Origen", "Notas", "Alta"],
      (data ?? []).map((a) => [a.name, a.phone, a.email, a.turma_id ? nombreGrupo.get(a.turma_id) : "", a.plan_valor, a.dia_vencimento, a.activo ? "Activo" : "Inactivo", a.origen, a.notes, String(a.created_at).slice(0, 10)]),
    );
  }

  if (tipo === "cobros") {
    let c = supabase
      .from("academia_cobros")
      .select("periodo, valor, pagado_gs, vence_at, pagado_at, pago_metodo, alumno:academia_alumnos!inner(name, phone, email, turma_id)")
      .order("vence_at")
      .limit(10000);
    const mes = p.get("mes");
    const estado = p.get("estado");
    if (mes && mes !== "todos") c = c.eq("periodo", mes);
    if (estado === "pagado") c = c.not("pagado_at", "is", null);
    if (estado === "pendiente") c = c.is("pagado_at", null).gte("vence_at", hoy);
    if (estado === "atrasado") c = c.is("pagado_at", null).lt("vence_at", hoy);
    if (estado === "sin-pagar") c = c.is("pagado_at", null);
    if (estado === "sena") c = c.is("pagado_at", null).gt("pagado_gs", 0);
    if (grupo === "sin") c = c.is("alumno.turma_id", null);
    else if (grupo) c = c.eq("alumno.turma_id", grupo);
    if (q) c = c.ilike("alumno.name", `%${q}%`);
    const { data, error } = await c;
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return csv(
      "cobros",
      ["Alumno", "WhatsApp", "Email", "Grupo", "Mes", "Valor (Gs.)", "Pagó (Gs.)", "Falta (Gs.)", "Vence", "Estado", "Pagado el", "Método"],
      (data ?? []).map((r) => {
        const a = uno(r.alumno as unknown as { name: string; phone: string | null; email: string | null; turma_id: string | null } | null);
        const pag = Number(r.pagado_gs ?? 0);
        const est = r.pagado_at ? "Pagado" : pag > 0 ? "Seña" : r.vence_at < hoy ? "Atrasado" : "Pendiente";
        return [a?.name, a?.phone, a?.email, a?.turma_id ? nombreGrupo.get(a.turma_id) : "", r.periodo, r.valor, pag, Number(r.valor) - pag, r.vence_at, est, r.pagado_at ? String(r.pagado_at).slice(0, 10) : "", r.pago_metodo];
      }),
    );
  }

  if (tipo === "inscritos") {
    const excl = await cargarExcluidos(supabase);
    let c = supabase
      .from("inscripciones_evento")
      .select("name, email, phone, created_at, whatsapp_click_at")
      .eq("evento", EVENTO.slug)
      .not("email", "in", enLista(excl))
      .order("created_at")
      .limit(10000);
    if (p.get("filtro") === "entraron") c = c.not("whatsapp_click_at", "is", null);
    if (p.get("filtro") === "faltan") c = c.is("whatsapp_click_at", null);
    if (q) c = c.or(`name.ilike.%${q}%,email.ilike.%${q}%,phone.ilike.%${q}%`);
    const { data, error } = await c;
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return csv(
      "inscritos-clase-gratis",
      ["Nombre", "Email", "WhatsApp", "Se inscribió", "Entró al grupo"],
      (data ?? []).map((i) => [i.name, i.email, i.phone, String(i.created_at).replace("T", " ").slice(0, 16), i.whatsapp_click_at ? "Sí" : "No"]),
    );
  }

  return NextResponse.json({ error: "tipo inválido" }, { status: 400 });
}
