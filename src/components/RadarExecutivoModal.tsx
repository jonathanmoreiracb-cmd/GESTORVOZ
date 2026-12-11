"use client";

import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowDownRight,
  ArrowUpRight,
  DollarSign,
  ExternalLink,
  Newspaper,
  RefreshCw,
  Sparkles,
  X,
} from "lucide-react";
import type {
  CotacoesTempoRealResponse,
  NoticiaExecutiva,
  RadarExecutivoData,
} from "@/types/radar";
import { cn } from "@/lib/format";

interface RadarExecutivoModalProps {
  aberto: boolean;
  dados: RadarExecutivoData | null;
  cotacoesAoVivo: CotacoesTempoRealResponse | null;
  carregando: boolean;
  onFechar: () => void;
  onAtualizar: () => void;
}

const CATEGORIAS_FILTRO: ("Todas" | NoticiaExecutiva["categoria"])[] = [
  "Todas",
  "Economia",
  "Negócios",
  "Tributos",
  "Tecnologia",
  "Mercado",
];

export function RadarExecutivoModal({
  aberto,
  dados,
  cotacoesAoVivo,
  carregando,
  onFechar,
  onAtualizar,
}: RadarExecutivoModalProps) {
  const [filtro, setFiltro] = useState<"Todas" | NoticiaExecutiva["categoria"]>(
    "Todas"
  );

  const noticiasFiltradas = useMemo(() => {
    if (!dados) return [];
    if (filtro === "Todas") return dados.noticias;
    return dados.noticias.filter((n) => n.categoria === filtro);
  }, [dados, filtro]);

  return (
    <AnimatePresence>
      {aberto && (
        <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onFechar}
            className="fixed inset-0 bg-black/45 backdrop-blur-xs"
          />

          <motion.div
            initial={{ y: 36, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 36, opacity: 0 }}
            transition={{ duration: 0.16, ease: "easeOut" }}
            onClick={(e) => e.stopPropagation()}
            className="relative z-10 flex max-h-[90dvh] w-full max-w-2xl flex-col rounded-t-[28px] border border-black/[0.08] bg-white shadow-2xl dark:border-white/[0.1] dark:bg-[#121215] sm:rounded-[28px]"
          >
            {/* Alça mobile */}
            <div className="mx-auto mt-2.5 h-1 w-10 rounded-full bg-zinc-200 dark:bg-zinc-700 sm:hidden" />

            {/* Header */}
            <div className="flex items-center justify-between gap-3 border-b border-black/[0.06] px-5 py-4 dark:border-white/[0.08]">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-zinc-950 text-white dark:bg-white dark:text-zinc-950">
                  <Newspaper className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="text-base font-semibold tracking-tight text-zinc-950 dark:text-white">
                    Radar Executivo
                  </h3>
                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                    Mercado e notícias curadas sem ruído
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={onAtualizar}
                  disabled={carregando}
                  title="Atualizar cotações e notícias"
                  className="touch-manipulation flex h-8 w-8 items-center justify-center rounded-full border border-black/[0.06] text-zinc-500 transition hover:bg-zinc-100 hover:text-zinc-900 disabled:opacity-50 dark:border-white/[0.08] dark:hover:bg-zinc-800 dark:hover:text-white"
                >
                  <RefreshCw
                    className={cn("h-3.5 w-3.5", carregando && "animate-spin")}
                  />
                </button>
                <button
                  type="button"
                  onClick={onFechar}
                  aria-label="Fechar Radar"
                  className="touch-manipulation rounded-full p-2 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Corpo rolável */}
            <div className="pb-safe flex-1 space-y-5 overflow-y-auto px-5 py-5">
              {carregando && !dados ? (
                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                    {[1, 2, 3, 4].map((i) => (
                      <div
                        key={i}
                        className="h-16 animate-pulse rounded-2xl bg-zinc-100 dark:bg-zinc-900"
                      />
                    ))}
                  </div>
                  <div className="h-24 animate-pulse rounded-2xl bg-zinc-100 dark:bg-zinc-900" />
                  <div className="h-24 animate-pulse rounded-2xl bg-zinc-100 dark:bg-zinc-900" />
                </div>
              ) : !dados ? (
                <div className="py-12 text-center text-xs text-zinc-400">
                  Não foi possível carregar o Radar agora. Toque em atualizar.
                </div>
              ) : (
                <>
                  {/* Destaque Dólar Comercial ao vivo */}
                  {cotacoesAoVivo?.dolar && (
                    <div className="rounded-2xl border border-black/[0.08] bg-zinc-950 p-4 text-white dark:border-white/[0.12] dark:bg-zinc-900">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/10 text-emerald-400">
                            <DollarSign className="h-4 w-4" />
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-semibold">
                                Dólar Comercial
                              </span>
                              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-medium text-emerald-400">
                                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
                                Ao vivo · {cotacoesAoVivo.dolar.atualizadoHora}
                              </span>
                            </div>
                            <p className="mt-0.5 text-[11px] text-zinc-400">
                              Mínima {cotacoesAoVivo.dolar.minima} · Máxima{" "}
                              {cotacoesAoVivo.dolar.maxima}
                            </p>
                          </div>
                        </div>

                        <div className="text-right">
                          <p className="tabular-nums text-2xl font-semibold tracking-tight">
                            {cotacoesAoVivo.dolar.valorFormatado}
                          </p>
                          <span
                            className={cn(
                              "inline-flex items-center gap-0.5 tabular-nums text-[11px] font-semibold",
                              cotacoesAoVivo.dolar.variacaoPct >= 0
                                ? "text-emerald-400"
                                : "text-rose-400"
                            )}
                          >
                            {cotacoesAoVivo.dolar.variacaoPct >= 0 ? (
                              <ArrowUpRight className="h-3 w-3" />
                            ) : (
                              <ArrowDownRight className="h-3 w-3" />
                            )}
                            {cotacoesAoVivo.dolar.variacaoPct >= 0 ? "+" : ""}
                            {cotacoesAoVivo.dolar.variacaoPct
                              .toFixed(2)
                              .replace(".", ",")}
                            %
                          </span>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Demais cotações */}
                  <div className="grid grid-cols-3 gap-2.5">
                    {(cotacoesAoVivo?.cotacoes || dados.cotacoes)
                      .filter((c) => c.simbolo !== "USD")
                      .map((cot) => {
                        const positiva =
                          cot.variacaoPct !== null && cot.variacaoPct >= 0;
                        return (
                          <div
                            key={cot.simbolo}
                            className="rounded-2xl border border-black/[0.06] bg-zinc-50/80 p-3 dark:border-white/[0.07] dark:bg-zinc-900/60"
                          >
                            <div className="flex items-center justify-between">
                              <span className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                                {cot.nome}
                              </span>
                              {cot.variacaoPct !== null && (
                                <span
                                  className={cn(
                                    "inline-flex items-center text-[10px] font-semibold tabular-nums",
                                    positiva
                                      ? "text-emerald-600 dark:text-emerald-400"
                                      : "text-rose-600 dark:text-rose-400"
                                  )}
                                >
                                  {positiva ? (
                                    <ArrowUpRight className="h-3 w-3" />
                                  ) : (
                                    <ArrowDownRight className="h-3 w-3" />
                                  )}
                                  {Math.abs(cot.variacaoPct).toFixed(2)}%
                                </span>
                              )}
                            </div>
                            <p className="mt-1 tabular-nums text-base font-semibold tracking-tight text-zinc-950 dark:text-white">
                              {cot.valor}
                            </p>
                          </div>
                        );
                      })}
                  </div>

                  {/* Resumo executivo do dia */}
                  <div className="rounded-2xl border border-black/[0.06] bg-zinc-950 p-4 text-white dark:border-white/[0.1] dark:bg-zinc-900">
                    <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-emerald-400">
                      <Sparkles className="h-3 w-3" />
                      <span>Síntese do Dia</span>
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-zinc-100 sm:text-sm">
                      {dados.resumoDoDia}
                    </p>
                  </div>

                  {/* Filtros por tema */}
                  <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                    {CATEGORIAS_FILTRO.map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setFiltro(cat)}
                        className={cn(
                          "shrink-0 rounded-full px-3 py-1.5 text-[11px] font-semibold transition",
                          filtro === cat
                            ? "bg-zinc-950 text-white dark:bg-white dark:text-zinc-950"
                            : "bg-zinc-100 text-zinc-600 hover:bg-zinc-200 dark:bg-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800"
                        )}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>

                  {/* Feed de notícias curadas */}
                  <div className="space-y-3">
                    {noticiasFiltradas.length === 0 ? (
                      <p className="py-8 text-center text-xs text-zinc-400">
                        Nenhuma manchete nesta categoria hoje.
                      </p>
                    ) : (
                      noticiasFiltradas.map((noticia) => (
                        <a
                          key={noticia.id}
                          href={noticia.link}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="group block rounded-2xl border border-black/[0.06] bg-zinc-50/70 p-4 transition hover:border-black/[0.14] hover:bg-white dark:border-white/[0.07] dark:bg-zinc-900/50 dark:hover:border-white/[0.16] dark:hover:bg-zinc-900"
                        >
                          <div className="flex items-center justify-between gap-2 text-[10px] text-zinc-400">
                            <div className="flex items-center gap-2">
                              <span className="rounded-full bg-white px-2 py-0.5 font-semibold text-zinc-700 dark:bg-zinc-800 dark:text-zinc-200">
                                {noticia.categoria}
                              </span>
                              <span>{noticia.fonte}</span>
                              <span>•</span>
                              <span>{noticia.publicadoEm}</span>
                            </div>
                            <ExternalLink className="h-3 w-3 opacity-50 transition group-hover:opacity-100" />
                          </div>

                          <h4 className="mt-2 text-sm font-semibold leading-snug text-zinc-950 dark:text-white">
                            {noticia.titulo}
                          </h4>

                          <p className="mt-1.5 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
                            {noticia.impacto}
                          </p>
                        </a>
                      ))
                    )}
                  </div>
                </>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
