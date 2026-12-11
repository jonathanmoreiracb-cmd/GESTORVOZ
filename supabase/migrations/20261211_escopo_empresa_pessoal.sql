-- ============================================================================
-- Migração Fase 1: Separação Empresa vs. Pessoal (escopo + saldo pessoal)
-- Execute este script no SQL Editor do Supabase (é idempotente e seguro).
-- ============================================================================

alter table public.profiles
  add column if not exists saldo_inicial_pessoal numeric(14, 2) not null default 0;

alter table public.transacoes
  add column if not exists escopo text not null default 'empresa'
  check (escopo in ('empresa', 'pessoal'));

alter table public.demandas
  add column if not exists escopo text not null default 'empresa'
  check (escopo in ('empresa', 'pessoal'));

create index if not exists idx_transacoes_user_escopo
  on public.transacoes (user_id, escopo, data_referencia desc);

create index if not exists idx_demandas_user_escopo
  on public.demandas (user_id, escopo, concluida);
