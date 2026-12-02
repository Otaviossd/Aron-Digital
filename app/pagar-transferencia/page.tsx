import PaginaPagoTransferencia from "./Cliente";

export const metadata = { title: "Pagar por transferencia", robots: { index: false } };

export default function Page() {
  return (
    <main className="mx-auto w-full max-w-xl px-4 py-10">
      <PaginaPagoTransferencia />
    </main>
  );
}
