"use client";

import { useMemo, useState } from "react";
import { Camera, Check, Plus, Repeat, Trash2 } from "lucide-react";
import type { Transacao } from "@/types/finance";
import {
  cn,
  diffDaysFromToday,
  formatBRL,
  formatDateShortBR,
  isOverdue,
} from "@/lib/format";

interface ContasPagarViewProps {
  transacoes: Transacao[];
  onDarBaixa: (id: string) => void;
  onExcluir: (id: string) => void;
  onAbrirManual: () => void;
  onAbrirCamera: () => void;
  onGerarRecorrentes: () => void;
}

const CATEGORIAS_FIXAS_PADRAO = new Set([
  "Aluguel & Estrutura",
  "Folha",
  "Sistemas & Assinaturas",
]);

function classificarNatureza(tx: Transacao): "fixo" | "variavel" {
  if (tx.natureza_custo) return tx.natureza_custo;
  return CATEGORIAS_FIXAS_PADRAO.has(tx.categoria) ? "fixo" : "variavel";
}

export function ContasPagarView({
  transacoes,
  onDarBaixa,
  onExcluir,
  onAbrirManual,
  onAbrirCamera,
  onGerarRecorrentes,
}: ContasPagarViewProps) {
  const [segmento, setSegmento] = useState<"fixo" | "variavel">("fixo");

  const despesas = useMemo(
    () =>
      transacoes
        .filter((t) => t.tipo === "despesa")
        .sort((a, b) => {
          if (a.status !== b.status) return a.status === "pendente" ? -1 : 1;
          return a.data_referencia.localeCompare(b.data_referencia);
        }),
    [transacoes]
  );

  const fixos = useMemo(
    () => despesas.filter((t) => classificarNatureza(t) === "fixo"),
    [despesas]
  );
  const variaveis = useMemo(
    () => despesas.filter((t) => classificarNatureza(t) === "variavel"),
    [despesas]
  );

  const totalFixos = fixos.reduce((acc, t) => acc + Number(t.valor), 0);
  const totalVariaveis = variaveis.reduce((acc, t) => acc + Number(t.valor), 0);
  const qtdRecorrentes = despesas.filter((t) => t.recorrente).length;
  const listaAtual = segmento === "fixo" ? fixos : variaveis;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold tracking-tight text-zinc-950 dark:text-white">
            Contas a Pagar &amp; Custos
          </h2>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Custos fixos, variáveis e recorrências mensais
          </p>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onAbrirCamera}
            className="inline-flex items-center gap-1.5 rounded-full border border-black/[0.08] bg-white px-3.5 py-2 text-xs font-medium text-zinc-800 transition active:scale-95 hover:bg-zinc-100 dark:border-white/[0.1] dark:bg-[#121215] dark:text-zinc-200 dark:hover:bg-zinc-800"
          >
            <Camera className="h-3.5 w-3.5" />
            Ler Boleto
          </button>
          <button
            type="button"
            onClick={onAbrirManual}
            className="inline-flex items-center gap-1.5 rounded-full bg-zinc-950 px-3.5 py-2 text-xs font-medium text-white shadow-sm transition active:scale-95 hover:bg-zinc-800 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200"
          >
            <Plus className="h-3.5 w-3.5" />
            Nova
          </button>
        </div>
      </div>

      {/* Banner discreto de Contas Recorrentes */}
      {qtdRecorrentes > 0 && (
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-black/[0.06] bg-white px-4 py-3 dark:border-white/[0.08] dark:bg-[#121215]">
          <div className="flex items-center gap-2 text-xs text-zinc-600 dark:text-zinc-300">
            <Repeat className="h-3.5 w-3.5 text-zinc-400" />
            <span>
              <strong>{qtdRecorrentes}</strong> conta(s) recorrente(s) mensais
            </span>
          </div>
          <button
            type="button"
            onClick={onGerarRecorrentes}
            className="rounded-full bg-zinc-100 px-3 py-1 text-[11px] font-semibold text-zinc-800 transition hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
          >
            Projetar próximo mês
          </button>
        </div>
      )}

      {/* Segmented Control estilo Apple */}
      <div className="grid grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={() => setSegmento("fixo")}
          className={cn(
            "rounded-2xl border p-4 text-left transition",
            segmento === "fixo"
              ? "border-zinc-900 bg-zinc-950 text-white shadow-sm dark:border-white dark:bg-white dark:text-zinc-950"
              : "border-black/[0.06] bg-white text-zinc-700 hover:bg-zinc-50 dark:border-white/[0.08] dark:bg-[#121215] dark:text-zinc-300"
          )}
        >
          <span className="text-xs opacity-75">Custos Fixos</span>
          <p className="mt-1 tabular-nums text-lg font-semibold">
            {formatBRL(totalFixos)}
          </p>
          <span className="text-[11px] opacity-65">
            {fixos.length} lançamento(s)
          </span>
        </button>

        <button
          type="button"
          onClick={() => setSegmento("variavel")}
          className={cn(
            "rounded-2xl border p-4 text-left transition",
            segmento === "variavel"
              ? "border-zinc-900 bg-zinc-950 text-white shadow-sm dark:border-white dark:bg-white dark:text-zinc-950"
              : "border-black/[0.06] bg-white text-zinc-700 hover:bg-zinc-50 dark:border-white/[0.08] dark:bg-[#121215] dark:text-zinc-300"
          )}
        >
          <span className="text-xs opacity-75">Custos Variáveis</span>
          <p className="mt-1 tabular-nums text-lg font-semibold">
            {formatBRL(totalVariaveis)}
          </p>
          <span className="text-[11px] opacity-65">
            {variaveis.length} lançamento(s)
          </span>
        </button>
      </div>

      {/* Legenda de status */}
      <div className="flex flex-wrap items-center gap-4 px-1 text-[11px] text-zinc-500 dark:text-zinc-400">
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-emerald-500" /> Pago
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-amber-500" /> Vence em breve
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-rose-500" /> Vencido
        </span>
      </div>

      {/* Lista de contas */}
      <div className="overflow-hidden rounded-3xl border border-black/[0.06] bg-white dark:border-white/[0.08] dark:bg-[#121215]">
        {listaAtual.length === 0 ? (
          <div className="px-6 py-12 text-center text-xs text-zinc-400">
            Nenhum custo {segmento === "fixo" ? "fixo" : "variável"} cadastrado.
          </div>
        ) : (
          <ul className="divide-y divide-black/[0.05] dark:divide-white/[0.06]">
            {listaAtual.map((conta) => {
              const pago = conta.status === "pago";
              const vencido = isOverdue(conta.data_referencia, conta.status);
              const dias = diffDaysFromToday(conta.data_referencia);

              let statusLabel = "Pago";
              let statusClass =
                "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400";
              let dotClass = "bg-emerald-500";

              if (!pago) {
                if (vencido) {
                  statusLabel = `Vencido há ${Math.abs(dias)}d`;
                  statusClass =
                    "bg-rose-500/10 text-rose-700 dark:text-rose-400";
                  dotClass = "bg-rose-500";
                } else {
                  statusLabel =
                    dias === 0 ? "Vence hoje" : `Vence em ${dias}d`;
                  statusClass =
                    "bg-amber-500/10 text-amber-700 dark:text-amber-400";
                  dotClass = "bg-amber-500";
                }
              }

              return (
                <li
                  key={conta.id}
                  className="flex items-center justify-between gap-3 px-4 py-3.5"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      className={cn("h-2.5 w-2.5 shrink-0 rounded-full", dotClass)}
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <p className="truncate text-sm font-medium text-zinc-900 dark:text-zinc-100">
                          {conta.titulo}
                        </p>
                        {conta.recorrente && (
                          <span
                            title="Conta recorrente mensal"
                            className="inline-flex shrink-0 items-center rounded-full bg-zinc-100 px-1.5 py-0.5 text-[9px] font-semibold text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400"
                          >
                            Mensal
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-zinc-500 dark:text-zinc-400">
                        <span>{conta.categoria}</span>
                        <span>•</span>
                        <span>{formatDateShortBR(conta.data_referencia)}</span>
                        <span
                          className={cn(
                            "rounded-full px-2 py-0.5 text-[10px] font-semibold",
                            statusClass
                          )}
                        >
                          {statusLabel}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <p className="tabular-nums text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                      {formatBRL(conta.valor)}
                    </p>
                    {!pago && (
                      <button
                        type="button"
                        onClick={() => onDarBaixa(conta.id)}
                        className="inline-flex items-center gap-1 rounded-full bg-zinc-950 px-3 py-1.5 text-[11px] font-medium text-white transition active:scale-95 hover:bg-zinc-800 dark:bg-white dark:text-zinc-950"
                      >
                        <Check className="h-3 w-3" />
                        Pagar
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onExcluir(conta.id)}
                      title="Excluir despesa"
                      aria-label={`Excluir ${conta.titulo}`}
                      className="touch-manipulation flex h-8 w-8 items-center justify-center rounded-full text-zinc-400 transition hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/10 dark:hover:text-rose-400"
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
