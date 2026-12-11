"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Check, Loader2, Sparkles, Trash2, X } from "lucide-react";
import {
  CATEGORIAS_FINANCEIRAS,
  FORMAS_PAGAMENTO,
  type EscopoVida,
  type IntencaoVozTipo,
  type ItemExtraidoVoz,
} from "@/types/finance";
import { cn } from "@/lib/format";

interface VoiceConfirmDrawerProps {
  aberto: boolean;
  transcricao: string;
  aviso?: string;
  refinandoIA?: boolean;
  itensIniciais: ItemExtraidoVoz[];
  onFechar: () => void;
  onConfirmar: (itens: ItemExtraidoVoz[]) => void;
}

const INTENCAO_META: Record<
  IntencaoVozTipo,
  { label: string; badgeClass: string }
> = {
  receita: {
    label: "Receita",
    badgeClass:
      "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20",
  },
  despesa: {
    label: "Despesa",
    badgeClass:
      "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300 border-black/5 dark:border-white/10",
  },
  conta_pagar: {
    label: "Conta a Pagar",
    badgeClass:
      "bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20",
  },
  demanda: {
    label: "Demanda",
    badgeClass:
      "bg-blue-500/10 text-blue-700 dark:text-blue-400 border-blue-500/20",
  },
  nota: {
    label: "Nota / Ideia",
    badgeClass:
      "bg-purple-500/10 text-purple-700 dark:text-purple-400 border-purple-500/20",
  },
};

export function VoiceConfirmDrawer({
  aberto,
  transcricao,
  aviso,
  refinandoIA = false,
  itensIniciais,
  onFechar,
  onConfirmar,
}: VoiceConfirmDrawerProps) {
  const [itens, setItens] = useState<ItemExtraidoVoz[]>(itensIniciais);
  const usuarioEditouRef = useRef(false);

  useEffect(() => {
    if (aberto) {
      usuarioEditouRef.current = false;
    }
  }, [aberto, transcricao]);

  useEffect(() => {
    if (!usuarioEditouRef.current) {
      setItens(itensIniciais);
    }
  }, [itensIniciais]);

  function updateItem(tempId: string, patch: Partial<ItemExtraidoVoz>) {
    usuarioEditouRef.current = true;
    setItens((prev) =>
      prev.map((item) => (item.tempId === tempId ? { ...item, ...patch } : item))
    );
  }

  function removeItem(tempId: string) {
    usuarioEditouRef.current = true;
    setItens((prev) => prev.filter((item) => item.tempId !== tempId));
  }

  return (
    <AnimatePresence>
      {aberto && (
        <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center">
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onFechar}
            className="fixed inset-0 bg-black/40 backdrop-blur-xs"
          />

          {/* Bottom-Sheet */}
          <motion.div
            initial={{ y: 36, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 36, opacity: 0 }}
            transition={{ duration: 0.16, ease: "easeOut" }}
            className="relative z-10 flex max-h-[88vh] w-full max-w-xl flex-col rounded-t-[28px] border border-black/[0.08] bg-white shadow-2xl dark:border-white/[0.1] dark:bg-[#121215] sm:rounded-[28px]"
          >
            {/* Alça superior mobile */}
            <div className="mx-auto mt-2.5 h-1 w-10 rounded-full bg-zinc-200 dark:bg-zinc-700 sm:hidden" />

            {/* Header */}
            <div className="flex items-start justify-between gap-3 border-b border-black/[0.06] px-5 py-4 dark:border-white/[0.08]">
              <div>
                <div className="flex items-center gap-2 text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>
                    {itens.length === 1
                      ? "1 item extraído por voz"
                      : `${itens.length} itens extraídos por voz`}
                  </span>
                  {refinandoIA && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-zinc-100 px-2 py-0.5 text-[10px] font-medium text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400">
                      <Loader2 className="h-2.5 w-2.5 animate-spin" />
                      Refinando IA
                    </span>
                  )}
                </div>
                <p className="mt-1 text-xs italic text-zinc-500 dark:text-zinc-400">
                  &ldquo;{transcricao}&rdquo;
                </p>
                {aviso && (
                  <p className="mt-1 text-[11px] text-amber-600 dark:text-amber-400">
                    {aviso}
                  </p>
                )}
              </div>

              <button
                type="button"
                onClick={onFechar}
                className="rounded-full p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Cards editáveis inline */}
            <div className="flex-1 space-y-3 overflow-y-auto px-5 py-4">
              {itens.length === 0 ? (
                <p className="py-8 text-center text-xs text-zinc-400">
                  Todos os itens foram removidos.
                </p>
              ) : (
                itens.map((item) => {
                  const meta = INTENCAO_META[item.intencao] || INTENCAO_META.despesa;
                  const semValor =
                    item.intencao === "demanda" || item.intencao === "nota";

                  return (
                    <div
                      key={item.tempId}
                      className="rounded-2xl border border-black/[0.07] bg-zinc-50/70 p-3.5 dark:border-white/[0.08] dark:bg-zinc-900/60"
                    >
                      <div className="mb-2.5 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          <select
                            value={item.intencao}
                            onChange={(e) =>
                              updateItem(item.tempId, {
                                intencao: e.target.value as IntencaoVozTipo,
                              })
                            }
                            className={cn(
                              "rounded-full border px-2.5 py-0.5 text-[11px] font-semibold focus:outline-none",
                              meta.badgeClass
                            )}
                          >
                            <option value="receita">Receita</option>
                            <option value="despesa">Despesa</option>
                            <option value="conta_pagar">Conta a Pagar</option>
                            <option value="demanda">Demanda</option>
                            <option value="nota">Nota / Ideia</option>
                          </select>

                          <button
                            type="button"
                            onClick={() =>
                              updateItem(item.tempId, {
                                escopo:
                                  (item.escopo || "empresa") === "empresa"
                                    ? "pessoal"
                                    : "empresa",
                              })
                            }
                            className={cn(
                              "rounded-full border px-2.5 py-0.5 text-[10px] font-semibold transition",
                              (item.escopo || "empresa") === "pessoal"
                                ? "border-violet-500/25 bg-violet-500/10 text-violet-700 dark:text-violet-300"
                                : "border-black/10 bg-white text-zinc-600 dark:border-white/10 dark:bg-zinc-800 dark:text-zinc-300"
                            )}
                            title="Toque para alternar entre Empresa e Pessoal"
                          >
                            {(item.escopo || "empresa") === "pessoal"
                              ? "Pessoal"
                              : "Empresa"}
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() => removeItem(item.tempId)}
                          className="rounded-full p-1 text-zinc-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/10"
                          title="Remover item"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      {/* Título + Valor inline */}
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                        <input
                          type="text"
                          value={item.titulo}
                          onChange={(e) =>
                            updateItem(item.tempId, { titulo: e.target.value })
                          }
                          placeholder="Descrição"
                          className="rounded-xl border border-black/[0.06] bg-white px-3 py-2 text-sm font-medium text-zinc-900 focus:border-zinc-400 focus:outline-none dark:border-white/[0.08] dark:bg-[#121215] dark:text-zinc-100 sm:col-span-2"
                        />

                        {!semValor && (
                          <div className="relative">
                            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs font-medium text-zinc-400">
                              R$
                            </span>
                            <input
                              type="number"
                              step="0.01"
                              min="0"
                              value={item.valor ?? ""}
                              onChange={(e) =>
                                updateItem(item.tempId, {
                                  valor: parseFloat(e.target.value) || 0,
                                })
                              }
                              className="w-full rounded-xl border border-black/[0.06] bg-white py-2 pl-8 pr-3 text-right tabular-nums text-sm font-semibold text-zinc-900 focus:border-zinc-400 focus:outline-none dark:border-white/[0.08] dark:bg-[#121215] dark:text-zinc-100"
                            />
                          </div>
                        )}
                      </div>

                      {/* Linha de metadados editáveis: Data, Categoria, Pagamento, Status */}
                      <div className="mt-2.5 grid grid-cols-2 gap-2 sm:grid-cols-4">
                        <input
                          type="date"
                          value={item.data_vencimento}
                          onChange={(e) =>
                            updateItem(item.tempId, {
                              data_vencimento: e.target.value,
                            })
                          }
                          className="rounded-xl border border-black/[0.06] bg-white px-2.5 py-1.5 text-xs text-zinc-700 focus:outline-none dark:border-white/[0.08] dark:bg-[#121215] dark:text-zinc-200"
                        />

                        {!semValor ? (
                          <>
                            <select
                              value={item.categoria}
                              onChange={(e) =>
                                updateItem(item.tempId, {
                                  categoria: e.target.value,
                                })
                              }
                              className="rounded-xl border border-black/[0.06] bg-white px-2.5 py-1.5 text-xs text-zinc-700 focus:outline-none dark:border-white/[0.08] dark:bg-[#121215] dark:text-zinc-200"
                            >
                              {CATEGORIAS_FINANCEIRAS.map((cat) => (
                                <option key={cat} value={cat}>
                                  {cat}
                                </option>
                              ))}
                            </select>

                            <select
                              value={item.forma_pagamento}
                              onChange={(e) =>
                                updateItem(item.tempId, {
                                  forma_pagamento: e.target.value,
                                })
                              }
                              className="rounded-xl border border-black/[0.06] bg-white px-2.5 py-1.5 text-xs text-zinc-700 focus:outline-none dark:border-white/[0.08] dark:bg-[#121215] dark:text-zinc-200"
                            >
                              {FORMAS_PAGAMENTO.map((fp) => (
                                <option key={fp} value={fp}>
                                  {fp}
                                </option>
                              ))}
                            </select>

                            <select
                              value={item.status}
                              onChange={(e) =>
                                updateItem(item.tempId, {
                                  status: e.target.value as
                                    | "pago"
                                    | "pendente"
                                    | "atrasado",
                                })
                              }
                              className="rounded-xl border border-black/[0.06] bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-700 focus:outline-none dark:border-white/[0.08] dark:bg-[#121215] dark:text-zinc-200"
                            >
                              <option value="pago">Pago / Recebido</option>
                              <option value="pendente">Pendente</option>
                              <option value="atrasado">Atrasado</option>
                            </select>
                          </>
                        ) : (
                          <select
                            value={item.prioridade || "media"}
                            onChange={(e) =>
                              updateItem(item.tempId, {
                                prioridade: e.target.value as
                                  | "alta"
                                  | "media"
                                  | "baixa",
                              })
                            }
                            className="rounded-xl border border-black/[0.06] bg-white px-2.5 py-1.5 text-xs text-zinc-700 focus:outline-none dark:border-white/[0.08] dark:bg-[#121215] dark:text-zinc-200"
                          >
                            <option value="alta">Prioridade Alta</option>
                            <option value="media">Prioridade Média</option>
                            <option value="baixa">Prioridade Baixa</option>
                          </select>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Footer de confirmação em 1 clique */}
            <div className="pb-safe flex items-center justify-between gap-3 border-t border-black/[0.06] px-5 py-4 dark:border-white/[0.08]">
              <button
                type="button"
                onClick={onFechar}
                className="rounded-full px-4 py-2.5 text-xs font-medium text-zinc-500 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800"
              >
                Cancelar
              </button>

              <button
                type="button"
                disabled={itens.length === 0}
                onClick={() => onConfirmar(itens)}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-full bg-zinc-950 px-5 py-3 text-sm font-semibold text-white shadow-sm transition active:scale-[0.98] disabled:opacity-40 hover:bg-zinc-800 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200"
              >
                <Check className="h-4 w-4" />
                Salvar {itens.length === 1 ? "1 lançamento" : `${itens.length} lançamentos`}
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
