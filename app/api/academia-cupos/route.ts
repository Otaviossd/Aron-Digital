import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { TURMAS } from "@/lib/turmas";

// Devuelve solo qué turmas están completas (no cuántos lugares quedan): el alumno no ve los números.
export async function GET() {
  const { data, error } = await createAdminClient().from("inscripciones_academia").select("turma_key").in("status", ["pending", "approved"]);
  if (error) return NextResponse.json({ agotadas: [] });
  const cuenta = new Map<string, number>();
  for (const r of data ?? []) cuenta.set(r.turma_key, (cuenta.get(r.turma_key) ?? 0) + 1);
  return NextResponse.json({ agotadas: TURMAS.filter((t) => (cuenta.get(t.key) ?? 0) >= t.cupos).map((t) => t.key) });
}
