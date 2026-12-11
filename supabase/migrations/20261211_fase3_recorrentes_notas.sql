-- ============================================================================
-- Migração Fase 3: Contas Recorrentes + Tabela de Notas & Ideias (Segundo Cérebro)
-- Execute este script no SQL Editor do Supabase (é idempotente e seguro).
-- ============================================================================

alter table public.transacoes
  add column if not exists recorrente boolean not null default false;

create table if not exists public.notas (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  titulo text not null,
  conteudo text not null default '',
  tag text not null default 'Ideia',
  escopo text not null default 'empresa' check (escopo in ('empresa', 'pessoal')),
  fixada boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_notas_user_escopo
  on public.notas (user_id, escopo, fixada desc, created_at desc);

alter table public.notas enable row level security;

drop policy if exists "notas_select_own" on public.notas;
create policy "notas_select_own"
  on public.notas for select
  using (auth.uid() = user_id);

drop policy if exists "notas_insert_own" on public.notas;
create policy "notas_insert_own"
  on public.notas for insert
  with check (auth.uid() = user_id);

drop policy if exists "notas_update_own" on public.notas;
create policy "notas_update_own"
  on public.notas for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "notas_delete_own" on public.notas;
create policy "notas_delete_own"
  on public.notas for delete
  using (auth.uid() = user_id);
