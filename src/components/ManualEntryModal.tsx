"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Check, X } from "lucide-react";
import {
  CATEGORIAS_FINANCEIRAS,
  FORMAS_PAGAMENTO,
  type EscopoVida,
  type NaturezaCusto,
  type StatusTransacao,
  type TipoTransacao,
} from "@/types/finance";
import type { NovaTransacaoInput } from "@/hooks/useFinanceStore";
import { cn, getTodayISO } from "@/lib/format";

interface ManualEntryModalProps {
  aberto: boolean;
  escopoPadrao?: EscopoVida;
  onFechar: () => void;
  onSalvar: (input: NovaTransacaoInput) => void;
}

export function ManualEntryModal({
  aberto,
  escopoPadrao = "empresa",
  onFechar,
  onSalvar,
}: ManualEntryModalProps) {
  const [tipo, setTipo] = useState<TipoTransacao>("despesa");
  const [escopo, setEscopo] = useState<EscopoVida>(escopoPadrao);
  const [titulo, setTitulo] = useState("");
  const [valor, setValor] = useState("");
  const [categoria, setCategoria] = useState<string>("Operacional");
  const [formaPagamento, setFormaPagamento] = useState<string>("Pix");
  const [status, setStatus] = useState<StatusTransacao>("pago");
  const [dataReferencia, setDataReferencia] = useState<string>(getTodayISO());
  const [naturezaCusto, setNaturezaCusto] = useState<NaturezaCusto>("variavel");
  const [recorrente, setRecorrente] = useState(false);

  useEffect(() => {
    if (aberto) {
      setEscopo(escopoPadrao);
    }
  }, [aberto, escopoPadrao]);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const valorNum = parseFloat(valor.replace(",", "."));
    if (!titulo.trim() || Number.isNaN(valorNum) || valorNum <= 0) return;

    onSalvar({
      tipo,
      titulo: titulo.trim(),
      valor: valorNum,
      categoria,
      forma_pagamento: formaPagamento,
      status,
      data_referencia: dataReferencia,
      origem: "manual",
      natureza_custo: tipo === "despesa" ? naturezaCusto : null,
      escopo,
      recorrente: tipo === "despesa" ? recorrente : false,
    });

    setTitulo("");
    setValor("");
    setRecorrente(false);
    onFechar();
  }

  return (
    <AnimatePresence>
      {aberto && (
        <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onFechar}
            className="fixed inset-0 bg-black/40 backdrop-blur-xs"
          />

          <motion.div
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{ type: "spring", stiffness: 340, damping: 32 }}
            className="relative z-10 w-full max-w-md rounded-t-[28px] border border-black/[0.08] bg-white p-5 shadow-2xl dark:border-white/[0.1] dark:bg-[#121215] sm:rounded-[28px]"
          >
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-base font-semibold tracking-tight text-zinc-950 dark:text-white">
                Novo Lançamento Manual
              </h3>
              <button
                type="button"
                onClick={onFechar}
                className="rounded-full p-1.5 text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-3.5">
              {/* Tipo: Despesa vs Receita + Escopo Empresa vs Pessoal */}
              <div className="grid grid-cols-2 gap-2">
                <div className="grid grid-cols-2 gap-1 rounded-2xl bg-zinc-100 p-1 dark:bg-zinc-900">
                  {(["despesa", "receita"] as TipoTransacao[]).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setTipo(t)}
                      className={cn(
                        "rounded-xl py-2 text-xs font-semibold transition",
                        tipo === t
                          ? "bg-white text-zinc-950 shadow-xs dark:bg-zinc-800 dark:text-white"
                          : "text-zinc-500 dark:text-zinc-400"
                      )}
                    >
                      {t === "despesa" ? "Despesa" : "Receita"}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-2 gap-1 rounded-2xl bg-zinc-100 p-1 dark:bg-zinc-900">
                  {(["empresa", "pessoal"] as EscopoVida[]).map((e) => (
                    <button
                      key={e}
                      type="button"
                      onClick={() => setEscopo(e)}
                      className={cn(
                        "rounded-xl py-2 text-xs font-semibold transition",
                        escopo === e
                          ? "bg-white text-zinc-950 shadow-xs dark:bg-zinc-800 dark:text-white"
                          : "text-zinc-500 dark:text-zinc-400"
                      )}
                    >
                      {e === "empresa" ? "Empresa" : "Pessoal"}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-medium text-zinc-500">
                  Descrição
                </label>
                <input
                  type="text"
                  required
                  value={titulo}
                  onChange={(e) => setTitulo(e.target.value)}
                  placeholder="Ex: Fornecedor de insumos"
                  className="w-full rounded-2xl border border-black/[0.08] bg-zinc-50 px-3.5 py-2.5 text-sm text-zinc-900 focus:border-zinc-400 focus:outline-none dark:border-white/[0.08] dark:bg-zinc-900 dark:text-zinc-100"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-zinc-500">
                    Valor (R$)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                    value={valor}
                    onChange={(e) => setValor(e.target.value)}
                    placeholder="0,00"
                    className="w-full rounded-2xl border border-black/[0.08] bg-zinc-50 px-3.5 py-2.5 tabular-nums text-sm font-semibold text-zinc-900 focus:border-zinc-400 focus:outline-none dark:border-white/[0.08] dark:bg-zinc-900 dark:text-zinc-100"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-zinc-500">
                    Data
                  </label>
                  <input
                    type="date"
                    required
                    value={dataReferencia}
                    onChange={(e) => setDataReferencia(e.target.value)}
                    className="w-full rounded-2xl border border-black/[0.08] bg-zinc-50 px-3.5 py-2.5 text-sm text-zinc-900 focus:border-zinc-400 focus:outline-none dark:border-white/[0.08] dark:bg-zinc-900 dark:text-zinc-100"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-zinc-500">
                    Categoria
                  </label>
                  <select
                    value={categoria}
                    onChange={(e) => setCategoria(e.target.value)}
                    className="w-full rounded-2xl border border-black/[0.08] bg-zinc-50 px-3 py-2.5 text-xs font-medium text-zinc-800 focus:outline-none dark:border-white/[0.08] dark:bg-zinc-900 dark:text-zinc-200"
                  >
                    {CATEGORIAS_FINANCEIRAS.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-medium text-zinc-500">
                    Forma de Pagamento
                  </label>
                  <select
                    value={formaPagamento}
                    onChange={(e) => setFormaPagamento(e.target.value)}
                    className="w-full rounded-2xl border border-black/[0.08] bg-zinc-50 px-3 py-2.5 text-xs font-medium text-zinc-800 focus:outline-none dark:border-white/[0.08] dark:bg-zinc-900 dark:text-zinc-200"
                  >
                    {FORMAS_PAGAMENTO.map((fp) => (
                      <option key={fp} value={fp}>
                        {fp}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-zinc-500">
                    Status
                  </label>
                  <select
                    value={status}
                    onChange={(e) =>
                      setStatus(e.target.value as StatusTransacao)
                    }
                    className="w-full rounded-2xl border border-black/[0.08] bg-zinc-50 px-3 py-2.5 text-xs font-medium text-zinc-800 focus:outline-none dark:border-white/[0.08] dark:bg-zinc-900 dark:text-zinc-200"
                  >
                    <option value="pago">
                      {tipo === "receita" ? "Recebido" : "Pago"}
                    </option>
                    <option value="pendente">Pendente</option>
                  </select>
                </div>

                {tipo === "despesa" && (
                  <div>
                    <label className="mb-1 block text-[11px] font-medium text-zinc-500">
                      Tipo de Custo
                    </label>
                    <select
                      value={naturezaCusto}
                      onChange={(e) =>
                        setNaturezaCusto(e.target.value as NaturezaCusto)
                      }
                      className="w-full rounded-2xl border border-black/[0.08] bg-zinc-50 px-3 py-2.5 text-xs font-medium text-zinc-800 focus:outline-none dark:border-white/[0.08] dark:bg-zinc-900 dark:text-zinc-200"
                    >
                      <option value="fixo">Custo Fixo</option>
                      <option value="variavel">Custo Variável</option>
                    </select>
                  </div>
                )}
              </div>

              {tipo === "despesa" && (
                <label className="flex cursor-pointer items-center justify-between rounded-2xl border border-black/[0.06] bg-zinc-50 px-3.5 py-2.5 text-xs text-zinc-700 dark:border-white/[0.08] dark:bg-zinc-900 dark:text-zinc-300">
                  <span className="font-medium">
                    Repetir todo mês (Conta recorrente)
                  </span>
                  <input
                    type="checkbox"
                    checked={recorrente}
                    onChange={(e) => setRecorrente(e.target.checked)}
                    className="h-4 w-4 accent-zinc-950 dark:accent-white"
                  />
                </label>
              )}

              <button
                type="submit"
                className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-full bg-zinc-950 py-3 text-sm font-semibold text-white transition active:scale-[0.98] hover:bg-zinc-800 dark:bg-white dark:text-zinc-950"
              >
                <Check className="h-4 w-4" />
                Salvar lançamento
              </button>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
