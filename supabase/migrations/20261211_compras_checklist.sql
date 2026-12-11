-- ============================================================================
-- Migração: Checklist interativo de itens por compra (lido de nota/comprovante)
-- Execute este script no SQL Editor do Supabase (é idempotente e seguro).
-- ============================================================================

alter table public.compras_pedidos
  add column if not exists itens_checklist jsonb not null default '[]'::jsonb;
