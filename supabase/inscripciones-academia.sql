-- Inscripciones a la academia presencial (página /academia). Correr una vez en el SQL Editor de Supabase.
-- Requiere supabase/panel.sql (academia_alumnos, academia_turmas, academia_cobros) y
-- supabase/pagos-transferencia.sql (bucket "comprobantes").
create table if not exists public.inscripciones_academia (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  nombre text not null,
  email text not null,
  phone text,
  turma_key text not null,
  turma_label text not null,
  nivel text not null check (nivel in ('iniciante','avanzado','educador')),
  mensualidad_gs integer not null,
  matricula_gs integer not null default 0,
  total_gs integer not null,
  comprobante_path text not null,
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  reviewed_at timestamptz,
  note text,
  alumno_id uuid references public.academia_alumnos(id) on delete set null
);
create index if not exists inscripciones_academia_status_idx on public.inscripciones_academia (status, created_at desc);
create index if not exists inscripciones_academia_turma_idx on public.inscripciones_academia (turma_key, status);

-- Solo el servidor (service role) toca esta tabla: RLS activo y sin políticas.
alter table public.inscripciones_academia enable row level security;

insert into storage.buckets (id, name, public) values ('comprobantes', 'comprobantes', false)
on conflict (id) do nothing;
