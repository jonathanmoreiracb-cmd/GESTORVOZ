-- ============================================================================
-- VoxCFO — Schema PostgreSQL / Supabase com Row Level Security (RLS)
-- Execute este script no SQL Editor do seu projeto Supabase.
-- ============================================================================

-- Extensão para UUIDs
create extension if not exists "pgcrypto";

-- ============================================================================
-- 1. TABELA: profiles
-- ============================================================================
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  nome_empresa text not null default 'Minha Empresa',
  saldo_inicial numeric(14, 2) not null default 0,
  saldo_inicial_pessoal numeric(14, 2) not null default 0,
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own"
  on public.profiles for select
  using (auth.uid() = id);

drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own"
  on public.profiles for insert
  with check (auth.uid() = id);

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own"
  on public.profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- Trigger automático para criar o profile ao cadastrar usuário no Supabase Auth
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, nome_empresa, saldo_inicial)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'nome_empresa', 'Minha Empresa'),
    coalesce((new.raw_user_meta_data ->> 'saldo_inicial')::numeric, 0)
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ============================================================================
-- 2. TABELA: transacoes
-- ============================================================================
create table if not exists public.transacoes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  tipo text not null check (tipo in ('receita', 'despesa')),
  titulo text not null,
  valor numeric(14, 2) not null check (valor >= 0),
  categoria text not null default 'Operacional',
  forma_pagamento text not null default 'Pix',
  status text not null default 'pago' check (status in ('pago', 'pendente')),
  data_referencia date not null default current_date,
  origem text not null default 'manual' check (origem in ('voz', 'manual')),
  natureza_custo text check (natureza_custo in ('fixo', 'variavel')),
  escopo text not null default 'empresa' check (escopo in ('empresa', 'pessoal')),
  created_at timestamptz not null default now()
);

create index if not exists idx_transacoes_user_data
  on public.transacoes (user_id, data_referencia desc);

create index if not exists idx_transacoes_user_status_tipo
  on public.transacoes (user_id, tipo, status);

alter table public.transacoes enable row level security;

drop policy if exists "transacoes_select_own" on public.transacoes;
create policy "transacoes_select_own"
  on public.transacoes for select
  using (auth.uid() = user_id);

drop policy if exists "transacoes_insert_own" on public.transacoes;
create policy "transacoes_insert_own"
  on public.transacoes for insert
  with check (auth.uid() = user_id);

drop policy if exists "transacoes_update_own" on public.transacoes;
create policy "transacoes_update_own"
  on public.transacoes for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "transacoes_delete_own" on public.transacoes;
create policy "transacoes_delete_own"
  on public.transacoes for delete
  using (auth.uid() = user_id);

-- ============================================================================
-- 3. TABELA: demandas
-- ============================================================================
create table if not exists public.demandas (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  titulo text not null,
  prioridade text not null default 'media' check (prioridade in ('alta', 'media', 'baixa')),
  prazo date,
  concluida boolean not null default false,
  escopo text not null default 'empresa' check (escopo in ('empresa', 'pessoal')),
  created_at timestamptz not null default now()
);

create index if not exists idx_demandas_user_concluida_prazo
  on public.demandas (user_id, concluida, prazo);

alter table public.demandas enable row level security;

drop policy if exists "demandas_select_own" on public.demandas;
create policy "demandas_select_own"
  on public.demandas for select
  using (auth.uid() = user_id);

drop policy if exists "demandas_insert_own" on public.demandas;
create policy "demandas_insert_own"
  on public.demandas for insert
  with check (auth.uid() = user_id);

drop policy if exists "demandas_update_own" on public.demandas;
create policy "demandas_update_own"
  on public.demandas for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "demandas_delete_own" on public.demandas;
create policy "demandas_delete_own"
  on public.demandas for delete
  using (auth.uid() = user_id);
