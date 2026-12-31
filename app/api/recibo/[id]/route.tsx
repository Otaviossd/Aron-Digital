import { ImageResponse } from "next/og";
import { reciboDe } from "@/lib/recibo";
import { fmtGs } from "@/lib/turmas";

// Imagen del recibo (1200x630): es la que WhatsApp muestra como vista previa del link del recibo.
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const r = await reciboDe(id);
  if (!r) return new Response("Recibo no encontrado", { status: 404 });

  const fila = (k: string, v: string, fuerte = false) => (
    <div style={{ display: "flex", justifyContent: "space-between", padding: "14px 0", borderBottom: "1px solid #E3E9F5", fontSize: 24 }}>
      <span style={{ color: "#56627A" }}>{k}</span>
      <span style={{ color: "#0D2B6B", fontWeight: fuerte ? 700 : 500 }}>{v}</span>
    </div>
  );

  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", background: "#EEF3FC", padding: 36, fontFamily: "sans-serif" }}>
        <div style={{ display: "flex", flexDirection: "column", width: 330, borderRadius: 24, padding: 36, color: "white", background: "linear-gradient(160deg, #4F8AEC 0%, #1543B0 100%)" }}>
          <span style={{ fontSize: 26, fontWeight: 700 }}>La Nueva Ola</span>
          <span style={{ fontSize: 18, opacity: 0.8 }}>Academy · Ciudad del Este</span>
          <div style={{ display: "flex", flexDirection: "column", marginTop: "auto" }}>
            <span style={{ fontSize: 18, opacity: 0.8 }}>Recibo</span>
            <span style={{ fontSize: 30, fontWeight: 700 }}>{r.numero}</span>
            <span style={{ fontSize: 18, opacity: 0.8, marginTop: 6 }}>{r.fecha}</span>
            <div style={{ display: "flex", marginTop: 26, alignSelf: "flex-start", background: "white", color: "#1543B0", fontSize: 22, fontWeight: 700, borderRadius: 999, padding: "8px 20px", alignItems: "center" }}>
              <div style={{ display: "flex", width: 12, height: 12, borderRadius: 999, background: r.saldo > 0 ? "#F59E0B" : "#22C55E", marginRight: 10 }} />
              {r.saldo > 0 ? "SEÑA" : "PAGADO"}
            </div>
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", flex: 1, marginLeft: 28, background: "white", borderRadius: 24, padding: "30px 40px" }}>
          <span style={{ fontSize: 20, color: "#56627A" }}>Alumno</span>
          <span style={{ fontSize: 36, fontWeight: 700, color: "#0D2B6B", marginBottom: 10 }}>{r.nombre}</span>
          {fila("Turma", r.turma)}
          {r.primeraClase ? fila("Primera clase", r.primeraClase) : null}
          {fila("Primera mensualidad", fmtGs(r.mensualidad))}
          {fila("Matrícula", r.matricula === 0 ? "Bonificada" : fmtGs(r.matricula))}
          {r.saldo > 0 ? fila(`Saldo${r.venceSaldo ? ` (vence ${r.venceSaldo})` : ""}`, fmtGs(r.saldo), true) : null}
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: "auto", paddingTop: 16 }}>
            <span style={{ fontSize: 26, color: "#0D2B6B", fontWeight: 600 }}>Total pagado</span>
            <span style={{ fontSize: 44, color: "#1543B0", fontWeight: 800 }}>{fmtGs(r.pagado)}</span>
          </div>
        </div>
      </div>
    ),
    { width: 1200, height: 630, headers: { "Cache-Control": "public, max-age=60" } },
  );
}
