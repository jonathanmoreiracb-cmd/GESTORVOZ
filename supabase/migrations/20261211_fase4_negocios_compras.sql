-- ============================================================================
-- Migração Fase 4: Multi-Negócios + Compras/Peças + Conferência + Storage
-- Execute este script no SQL Editor do Supabase (é idempotente e seguro).
-- ============================================================================

-- 1. Tabela de Negócios / Unidades (ex: Fitch Tecnologia, Assistência Técnica, Obras)
create table if not exists public.negocios (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  nome text not null,
  segmento text not null default 'Loja',
  cor text not null default 'sky',
  created_at timestamptz not null default now()
);

create index if not exists idx_negocios_user
  on public.negocios (user_id, created_at asc);

alter table public.negocios enable row level security;

drop policy if exists "negocios_select_own" on public.negocios;
create policy "negocios_select_own"
  on public.negocios for select
  using (auth.uid() = user_id);

drop policy if exists "negocios_insert_own" on public.negocios;
create policy "negocios_insert_own"
  on public.negocios for insert
  with check (auth.uid() = user_id);

drop policy if exists "negocios_update_own" on public.negocios;
create policy "negocios_update_own"
  on public.negocios for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "negocios_delete_own" on public.negocios;
create policy "negocios_delete_own"
  on public.negocios for delete
  using (auth.uid() = user_id);

-- 2. Tabela de Compras / Peças / Pedidos com Conferência de Chegada
create table if not exists public.compras_pedidos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  negocio_id uuid references public.negocios (id) on delete set null,
  negocio_nome text not null default 'Geral',
  fornecedor text not null,
  itens text not null,
  valor numeric(14, 2) not null default 0 check (valor >= 0),
  data_compra date not null default current_date,
  status_entrega text not null default 'aguardando' check (status_entrega in ('aguardando', 'conferido', 'divergencia')),
  observacao_conferencia text,
  comprovante_url text,
  conferido_em timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_compras_user_status
  on public.compras_pedidos (user_id, status_entrega, data_compra desc);

alter table public.compras_pedidos enable row level security;

drop policy if exists "compras_select_own" on public.compras_pedidos;
create policy "compras_select_own"
  on public.compras_pedidos for select
  using (auth.uid() = user_id);

drop policy if exists "compras_insert_own" on public.compras_pedidos;
create policy "compras_insert_own"
  on public.compras_pedidos for insert
  with check (auth.uid() = user_id);

drop policy if exists "compras_update_own" on public.compras_pedidos;
create policy "compras_update_own"
  on public.compras_pedidos for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "compras_delete_own" on public.compras_pedidos;
create policy "compras_delete_own"
  on public.compras_pedidos for delete
  using (auth.uid() = user_id);

-- 3. Bucket de Storage para fotos de comprovantes e pedidos
insert into storage.buckets (id, name, public)
values ('comprovantes', 'comprovantes', true)
on conflict (id) do nothing;

drop policy if exists "comprovantes_select_public" on storage.objects;
create policy "comprovantes_select_public"
  on storage.objects for select
  using (bucket_id = 'comprovantes');

drop policy if exists "comprovantes_insert_own" on storage.objects;
create policy "comprovantes_insert_own"
  on storage.objects for insert
  with check (
    bucket_id = 'comprovantes'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

drop policy if exists "comprovantes_delete_own" on storage.objects;
create policy "comprovantes_delete_own"
  on storage.objects for delete
  using (
    bucket_id = 'comprovantes'
    and auth.uid()::text = (storage.foldername(name))[1]
  );
