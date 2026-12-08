"use client";

import { useMemo, useState } from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  Check,
  Mic,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import {
  CATEGORIAS_FINANCEIRAS,
  type Transacao,
} from "@/types/finance";
import {
  addDaysISO,
  cn,
  formatBRL,
  formatDateShortBR,
  getTodayISO,
} from "@/lib/format";

type PeriodoFiltro = "hoje" | "semana" | "mes" | "todos";

interface FluxoCaixaViewProps {
  transacoes: Transacao[];
  onAbrirManual: () => void;
  onDarBaixa: (id: string) => void;
  onExcluir: (id: string) => void;
}

export function FluxoCaixaView({
  transacoes,
  onAbrirManual,
  onDarBaixa,
  onExcluir,
}: FluxoCaixaViewProps) {
  const [periodo, setPeriodo] = useState<PeriodoFiltro>("mes");
  const [categoria, setCategoria] = useState<string>("Todas");
  const [busca, setBusca] = useState("");

  const hoje = getTodayISO();
  const inicioSemana = addDaysISO(hoje, -7);
  const fimSemana = addDaysISO(hoje, 7);
  const mesAtual = hoje.slice(0, 7);

  const filtradas = useMemo(() => {
    return transacoes
      .filter((t) => {
        if (periodo === "hoje" && t.data_referencia !== hoje) return false;
        if (
          periodo === "semana" &&
          (t.data_referencia < inicioSemana || t.data_referencia > fimSemana)
        ) {
          return false;
        }
        if (periodo === "mes" && !t.data_referencia.startsWith(mesAtual)) {
          return false;
        }
        if (categoria !== "Todas" && t.categoria !== categoria) return false;
        if (busca.trim()) {
          const q = busca.toLowerCase();
          return (
            t.titulo.toLowerCase().includes(q) ||
            t.categoria.toLowerCase().includes(q) ||
            t.forma_pagamento.toLowerCase().includes(q)
          );
        }
        return true;
      })
      .sort((a, b) => b.data_referencia.localeCompare(a.data_referencia));
  }, [transacoes, periodo, categoria, busca, hoje, inicioSemana, fimSemana, mesAtual]);

  const totais = useMemo(() => {
    let entradas = 0;
    let saidas = 0;
    for (const t of filtradas) {
      if (t.tipo === "receita") entradas += Number(t.valor) || 0;
      else saidas += Number(t.valor) || 0;
    }
    return { entradas, saidas, saldo: entradas - saidas };
  }, [filtradas]);

  return (
    <div className="space-y-4">
      {/* Cabeçalho com botão + Novo */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold tracking-tight text-zinc-950 dark:text-white">
            Fluxo de Caixa
          </h2>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Entradas e saídas em ordem cronológica
          </p>
        </div>

        <button
          type="button"
          onClick={onAbrirManual}
          className="inline-flex items-center gap-1.5 rounded-full bg-zinc-950 px-4 py-2 text-xs font-medium text-white shadow-sm transition active:scale-95 hover:bg-zinc-800 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200"
        >
          <Plus className="h-3.5 w-3.5" />
          Novo
        </button>
      </div>

      {/* Filtros rápidos */}
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="inline-flex rounded-full border border-black/[0.06] bg-white p-1 dark:border-white/[0.08] dark:bg-[#121215]">
          {(
            [
              ["hoje", "Hoje"],
              ["semana", "Semana"],
              ["mes", "Mês"],
              ["todos", "Todos"],
            ] as [PeriodoFiltro, string][]
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setPeriodo(key)}
              className={cn(
                "rounded-full px-3.5 py-1.5 text-xs font-medium transition",
                periodo === key
                  ? "bg-zinc-950 text-white dark:bg-white dark:text-zinc-950"
                  : "text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
              )}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <div className="relative flex-1 sm:w-44">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
            <input
              type="text"
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder="Buscar..."
              className="w-full rounded-full border border-black/[0.06] bg-white py-1.5 pl-8 pr-3 text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-400 focus:outline-none dark:border-white/[0.08] dark:bg-[#121215] dark:text-zinc-100"
            />
          </div>

          <select
            aria-label="Filtrar por categoria"
            value={categoria}
            onChange={(e) => setCategoria(e.target.value)}
            className="rounded-full border border-black/[0.06] bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 focus:border-zinc-400 focus:outline-none dark:border-white/[0.08] dark:bg-[#121215] dark:text-zinc-200"
          >
            <option value="Todas">Categoria: Todas</option>
            {CATEGORIAS_FINANCEIRAS.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Resumo do período filtrado */}
      <div className="grid grid-cols-3 gap-2.5 rounded-2xl border border-black/[0.06] bg-white p-3.5 dark:border-white/[0.08] dark:bg-[#121215]">
        <div>
          <span className="text-[11px] text-zinc-500 dark:text-zinc-400">
            Entradas
          </span>
          <p className="mt-0.5 tabular-nums text-sm font-semibold text-emerald-600 dark:text-emerald-400">
            {formatBRL(totais.entradas)}
          </p>
        </div>
        <div>
          <span className="text-[11px] text-zinc-500 dark:text-zinc-400">
            Saídas
          </span>
          <p className="mt-0.5 tabular-nums text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            {formatBRL(totais.saidas)}
          </p>
        </div>
        <div>
          <span className="text-[11px] text-zinc-500 dark:text-zinc-400">
            Resultado
          </span>
          <p
            className={cn(
              "mt-0.5 tabular-nums text-sm font-semibold",
              totais.saldo >= 0
                ? "text-emerald-600 dark:text-emerald-400"
                : "text-rose-600 dark:text-rose-400"
            )}
          >
            {formatBRL(totais.saldo)}
          </p>
        </div>
      </div>

      {/* Lista cronológica */}
      <div className="overflow-hidden rounded-3xl border border-black/[0.06] bg-white dark:border-white/[0.08] dark:bg-[#121215]">
        {filtradas.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
              Nenhum lançamento neste filtro
            </p>
            <p className="mt-1 text-xs text-zinc-400">
              Fale no microfone ou clique em &ldquo;+ Novo&rdquo; para registrar.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-black/[0.05] dark:divide-white/[0.06]">
            {filtradas.map((tx) => {
              const isReceita = tx.tipo === "receita";
              return (
                <li
                  key={tx.id}
                  className="flex items-center justify-between gap-3 px-4 py-3.5 transition hover:bg-zinc-50/70 dark:hover:bg-white/[0.02]"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <div
                      className={cn(
                        "flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl",
                        isReceita
                          ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                          : "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300"
                      )}
                    >
                      {isReceita ? (
                        <ArrowDownLeft className="h-4 w-4" />
                      ) : (
                        <ArrowUpRight className="h-4 w-4" />
                      )}
                    </div>

                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <p className="truncate text-sm font-medium text-zinc-900 dark:text-zinc-100">
                          {tx.titulo}
                        </p>
                        {tx.origem === "voz" && (
                          <span
                            title="Registrado por voz"
                            className="inline-flex shrink-0 items-center rounded-full bg-zinc-100 p-1 text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400"
                          >
                            <Mic className="h-2.5 w-2.5" />
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-zinc-500 dark:text-zinc-400">
                        <span>{tx.categoria}</span>
                        <span>•</span>
                        <span>{tx.forma_pagamento}</span>
                        <span>•</span>
                        <span>{formatDateShortBR(tx.data_referencia)}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2.5">
                    <div className="text-right">
                      <p
                        className={cn(
                          "tabular-nums text-sm font-semibold",
                          isReceita
                            ? "text-emerald-600 dark:text-emerald-400"
                            : "text-zinc-900 dark:text-zinc-100"
                        )}
                      >
                        {isReceita ? "+" : "-"}
                        {formatBRL(tx.valor)}
                      </p>
                      <span
                        className={cn(
                          "inline-block text-[10px] font-medium",
                          tx.status === "pago"
                            ? "text-emerald-600 dark:text-emerald-400"
                            : "text-amber-600 dark:text-amber-400"
                        )}
                      >
                        {tx.status === "pago"
                          ? isReceita
                            ? "Recebido"
                            : "Pago"
                          : "Pendente"}
                      </span>
                    </div>

                    {tx.status === "pendente" && (
                      <button
                        type="button"
                        onClick={() => onDarBaixa(tx.id)}
                        title="Dar baixa"
                        className="flex h-7 w-7 items-center justify-center rounded-full border border-emerald-500/30 bg-emerald-500/10 text-emerald-600 transition hover:bg-emerald-500 hover:text-white dark:text-emerald-400"
                      >
                        <Check className="h-3.5 w-3.5" />
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => onExcluir(tx.id)}
                      title="Excluir lançamento"
                      className="flex h-7 w-7 items-center justify-center rounded-full text-zinc-400 transition hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/10 dark:hover:text-rose-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
