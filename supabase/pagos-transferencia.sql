-- Pagos por transferencia en guaraníes (alias / QR). Correr una vez en el SQL Editor de Supabase.
create table if not exists public.pagos_manuales (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  email text not null,
  name text,
  phone text,
  plan text not null check (plan in ('trial','promo')),
  amount_gs integer not null,
  amount_usd numeric(8,2) not null,
  comprobante_path text not null,
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  reviewed_at timestamptz,
  note text
);
create index if not exists pagos_manuales_status_idx on public.pagos_manuales (status, created_at desc);

-- Solo el servidor (service role) toca esta tabla: RLS activo y sin políticas.
alter table public.pagos_manuales enable row level security;

-- Bucket privado para los comprobantes.
insert into storage.buckets (id, name, public) values ('comprobantes', 'comprobantes', false)
on conflict (id) do nothing;
