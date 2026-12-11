"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import {
  Calendar,
  Check,
  FileText,
  Pin,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import type {
  Demanda,
  NotaExecutiva,
  PrioridadeDemanda,
} from "@/types/finance";
import { cn, formatDateShortBR, getTodayISO } from "@/lib/format";

interface DemandasViewProps {
  demandas: Demanda[];
  notas: NotaExecutiva[];
  onAdicionar: (input: {
    titulo: string;
    prioridade: PrioridadeDemanda;
    prazo: string | null;
  }) => void;
  onAlternar: (id: string) => void;
  onExcluir: (id: string) => void;
  onAdicionarNota: (input: {
    titulo: string;
    conteudo: string;
    tag: string;
  }) => void;
  onFixarNota: (id: string) => void;
  onExcluirNota: (id: string) => void;
}

const PRIORIDADE_STYLE: Record<PrioridadeDemanda, string> = {
  alta: "bg-rose-500/10 text-rose-600 dark:text-rose-400",
  media: "bg-amber-500/10 text-amber-700 dark:text-amber-400",
  baixa: "bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400",
};

const PRIORIDADE_LABEL: Record<PrioridadeDemanda, string> = {
  alta: "Alta",
  media: "Média",
  baixa: "Baixa",
};

const TAGS_NOTA = ["Ideia", "Reunião", "Estratégia", "Decisão", "Pessoal"];

export function DemandasView({
  demandas,
  notas,
  onAdicionar,
  onAlternar,
  onExcluir,
  onAdicionarNota,
  onFixarNota,
  onExcluirNota,
}: DemandasViewProps) {
  const [subAba, setSubAba] = useState<"pendencias" | "notas">("pendencias");

  // Estado Pendências
  const [titulo, setTitulo] = useState("");
  const [prioridade, setPrioridade] = useState<PrioridadeDemanda>("media");
  const [prazo, setPrazo] = useState<string>(getTodayISO());

  // Estado Notas & Ideias
  const [notaTitulo, setNotaTitulo] = useState("");
  const [notaConteudo, setNotaConteudo] = useState("");
  const [notaTag, setNotaTag] = useState("Ideia");
  const [buscaNota, setBuscaNota] = useState("");

  const abertas = demandas.filter((d) => !d.concluida);
  const concluidas = demandas.filter((d) => d.concluida);

  const notasFiltradas = notas
    .filter((n) => {
      if (!buscaNota.trim()) return true;
      const q = buscaNota.toLowerCase();
      return (
        n.titulo.toLowerCase().includes(q) ||
        n.conteudo.toLowerCase().includes(q) ||
        n.tag.toLowerCase().includes(q)
      );
    })
    .sort((a, b) => Number(b.fixada) - Number(a.fixada));

  function handleSubmitDemanda(e: React.FormEvent) {
    e.preventDefault();
    if (!titulo.trim()) return;
    onAdicionar({
      titulo: titulo.trim(),
      prioridade,
      prazo: prazo || null,
    });
    setTitulo("");
  }

  function handleSubmitNota(e: React.FormEvent) {
    e.preventDefault();
    if (!notaTitulo.trim()) return;
    onAdicionarNota({
      titulo: notaTitulo.trim(),
      conteudo: notaConteudo.trim(),
      tag: notaTag,
    });
    setNotaTitulo("");
    setNotaConteudo("");
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold tracking-tight text-zinc-950 dark:text-white">
            {subAba === "pendencias"
              ? "Demandas & Pendências"
              : "Notas & Ideias"}
          </h2>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            {subAba === "pendencias"
              ? "Checklist operacional por voz ou digitação rápida"
              : "Segundo cérebro para decisões, reuniões e insights por voz"}
          </p>
        </div>

        {/* Seletor Pendências vs Notas & Ideias */}
        <div className="inline-flex rounded-full border border-black/[0.06] bg-white p-1 dark:border-white/[0.08] dark:bg-[#121215]">
          <button
            type="button"
            onClick={() => setSubAba("pendencias")}
            className={cn(
              "rounded-full px-3.5 py-1.5 text-xs font-semibold transition",
              subAba === "pendencias"
                ? "bg-zinc-950 text-white dark:bg-white dark:text-zinc-950"
                : "text-zinc-500 hover:text-zinc-900 dark:text-zinc-400"
            )}
          >
            Pendências ({abertas.length})
          </button>
          <button
            type="button"
            onClick={() => setSubAba("notas")}
            className={cn(
              "rounded-full px-3.5 py-1.5 text-xs font-semibold transition",
              subAba === "notas"
                ? "bg-zinc-950 text-white dark:bg-white dark:text-zinc-950"
                : "text-zinc-500 hover:text-zinc-900 dark:text-zinc-400"
            )}
          >
            Notas ({notas.length})
          </button>
        </div>
      </div>

      {subAba === "pendencias" ? (
        <>
          {/* Entrada manual ultra-rápida */}
          <form
            onSubmit={handleSubmitDemanda}
            className="rounded-3xl border border-black/[0.06] bg-white p-3.5 shadow-[0_2px_12px_rgba(15,23,42,0.03)] dark:border-white/[0.08] dark:bg-[#121215]"
          >
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={titulo}
                onChange={(e) => setTitulo(e.target.value)}
                placeholder="Ex: Cobrar nota fiscal do fornecedor X..."
                className="flex-1 bg-transparent px-2 py-1.5 text-sm text-zinc-900 placeholder:text-zinc-400 focus:outline-none dark:text-zinc-100"
              />
              <button
                type="submit"
                className="inline-flex shrink-0 items-center gap-1 rounded-full bg-zinc-950 px-3.5 py-2 text-xs font-medium text-white transition active:scale-95 hover:bg-zinc-800 dark:bg-white dark:text-zinc-950"
              >
                <Plus className="h-3.5 w-3.5" />
                Adicionar
              </button>
            </div>

            <div className="mt-2.5 flex flex-wrap items-center gap-2 border-t border-black/[0.05] pt-2.5 dark:border-white/[0.06]">
              <div className="inline-flex items-center gap-1 rounded-full bg-zinc-100 p-0.5 dark:bg-zinc-900">
                {(["alta", "media", "baixa"] as PrioridadeDemanda[]).map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setPrioridade(p)}
                    className={cn(
                      "rounded-full px-2.5 py-1 text-[11px] font-medium transition",
                      prioridade === p
                        ? "bg-white text-zinc-950 shadow-xs dark:bg-zinc-800 dark:text-white"
                        : "text-zinc-500 hover:text-zinc-800 dark:text-zinc-400"
                    )}
                  >
                    {PRIORIDADE_LABEL[p]}
                  </button>
                ))}
              </div>

              <label className="inline-flex items-center gap-1.5 rounded-full border border-black/[0.06] px-2.5 py-1 text-[11px] text-zinc-500 dark:border-white/[0.08] dark:text-zinc-400">
                <Calendar className="h-3 w-3" />
                <input
                  type="date"
                  value={prazo}
                  onChange={(e) => setPrazo(e.target.value)}
                  className="bg-transparent text-zinc-700 focus:outline-none dark:text-zinc-200"
                />
              </label>
            </div>
          </form>

          {/* Pendentes */}
          <div className="overflow-hidden rounded-3xl border border-black/[0.06] bg-white dark:border-white/[0.08] dark:bg-[#121215]">
            <div className="border-b border-black/[0.05] px-4 py-2.5 text-xs font-semibold text-zinc-500 dark:border-white/[0.06] dark:text-zinc-400">
              Em aberto ({abertas.length})
            </div>

            {abertas.length === 0 ? (
              <div className="px-6 py-10 text-center text-xs text-zinc-400">
                Tudo em dia! Nenhuma pendência aberta.
              </div>
            ) : (
              <ul className="divide-y divide-black/[0.05] dark:divide-white/[0.06]">
                {abertas.map((demanda) => (
                  <motion.li
                    layout
                    key={demanda.id}
                    className="flex items-center justify-between gap-3 px-4 py-3.5"
                  >
                    <button
                      type="button"
                      onClick={() => onAlternar(demanda.id)}
                      className="flex min-w-0 flex-1 items-start gap-3 text-left"
                    >
                      <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-zinc-300 transition hover:border-emerald-500 dark:border-zinc-700" />
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                          {demanda.titulo}
                        </p>
                        <div className="mt-1 flex items-center gap-2 text-[11px]">
                          <span
                            className={cn(
                              "rounded-full px-2 py-0.5 font-semibold",
                              PRIORIDADE_STYLE[demanda.prioridade]
                            )}
                          >
                            {PRIORIDADE_LABEL[demanda.prioridade]}
                          </span>
                          <span className="text-zinc-400">
                            {formatDateShortBR(demanda.prazo)}
                          </span>
                        </div>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => onExcluir(demanda.id)}
                      title="Excluir demanda"
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-zinc-400 transition hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/10"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </motion.li>
                ))}
              </ul>
            )}
          </div>

          {/* Concluídas */}
          {concluidas.length > 0 && (
            <div className="overflow-hidden rounded-3xl border border-black/[0.06] bg-white/70 dark:border-white/[0.06] dark:bg-[#121215]/70">
              <div className="border-b border-black/[0.05] px-4 py-2.5 text-xs font-semibold text-zinc-400 dark:border-white/[0.06]">
                Concluídas ({concluidas.length})
              </div>
              <ul className="divide-y divide-black/[0.04] dark:divide-white/[0.05]">
                {concluidas.map((demanda) => (
                  <li
                    key={demanda.id}
                    className="flex items-center justify-between gap-3 px-4 py-3 opacity-65"
                  >
                    <button
                      type="button"
                      onClick={() => onAlternar(demanda.id)}
                      className="flex min-w-0 flex-1 items-center gap-3 text-left"
                    >
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-500 text-white">
                        <Check className="h-3 w-3" />
                      </span>
                      <p className="truncate text-sm text-zinc-500 line-through dark:text-zinc-400">
                        {demanda.titulo}
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => onExcluir(demanda.id)}
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-zinc-400 hover:text-rose-500"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </>
      ) : (
        /* Sub-aba Notas & Ideias (Segundo Cérebro) */
        <div className="space-y-4">
          <form
            onSubmit={handleSubmitNota}
            className="space-y-2.5 rounded-3xl border border-black/[0.06] bg-white p-4 shadow-[0_2px_12px_rgba(15,23,42,0.03)] dark:border-white/[0.08] dark:bg-[#121215]"
          >
            <input
              type="text"
              value={notaTitulo}
              onChange={(e) => setNotaTitulo(e.target.value)}
              placeholder="Título da ideia, decisão ou anotação..."
              className="w-full bg-transparent text-sm font-medium text-zinc-900 placeholder:text-zinc-400 focus:outline-none dark:text-zinc-100"
            />
            <textarea
              rows={2}
              value={notaConteudo}
              onChange={(e) => setNotaConteudo(e.target.value)}
              placeholder="Detalhes opcionais (ou dite pelo microfone: 'Anotar ideia: ...')"
              className="w-full resize-none bg-transparent text-xs text-zinc-600 placeholder:text-zinc-400 focus:outline-none dark:text-zinc-300"
            />
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-black/[0.05] pt-2.5 dark:border-white/[0.06]">
              <div className="flex flex-wrap gap-1">
                {TAGS_NOTA.map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => setNotaTag(tag)}
                    className={cn(
                      "rounded-full px-2.5 py-1 text-[10px] font-semibold transition",
                      notaTag === tag
                        ? "bg-zinc-950 text-white dark:bg-white dark:text-zinc-950"
                        : "bg-zinc-100 text-zinc-500 hover:text-zinc-900 dark:bg-zinc-900 dark:text-zinc-400"
                    )}
                  >
                    {tag}
                  </button>
                ))}
              </div>

              <button
                type="submit"
                disabled={!notaTitulo.trim()}
                className="inline-flex items-center gap-1 rounded-full bg-zinc-950 px-3.5 py-1.5 text-xs font-medium text-white transition active:scale-95 disabled:opacity-40 dark:bg-white dark:text-zinc-950"
              >
                <Plus className="h-3.5 w-3.5" />
                Salvar nota
              </button>
            </div>
          </form>

          {/* Busca rápida de notas */}
          {notas.length > 0 && (
            <div className="relative">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
              <input
                type="text"
                value={buscaNota}
                onChange={(e) => setBuscaNota(e.target.value)}
                placeholder="Buscar nas suas notas e ideias..."
                className="w-full rounded-full border border-black/[0.06] bg-white py-2 pl-9 pr-4 text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-400 focus:outline-none dark:border-white/[0.08] dark:bg-[#121215] dark:text-zinc-100"
              />
            </div>
          )}

          {notasFiltradas.length === 0 ? (
            <div className="rounded-3xl border border-black/[0.06] bg-white px-6 py-10 text-center dark:border-white/[0.08] dark:bg-[#121215]">
              <FileText className="mx-auto h-6 w-6 text-zinc-300 dark:text-zinc-700" />
              <p className="mt-2 text-xs font-medium text-zinc-600 dark:text-zinc-300">
                Nenhuma nota encontrada
              </p>
              <p className="mt-1 text-[11px] text-zinc-400">
                Dite no microfone &ldquo;Anotar ideia: ...&rdquo; ou escreva
                acima.
              </p>
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {notasFiltradas.map((nota) => (
                <div
                  key={nota.id}
                  className={cn(
                    "flex flex-col justify-between rounded-3xl border p-4 transition",
                    nota.fixada
                      ? "border-zinc-900/20 bg-white shadow-xs dark:border-white/20 dark:bg-[#16161b]"
                      : "border-black/[0.06] bg-white dark:border-white/[0.08] dark:bg-[#121215]"
                  )}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded-full bg-zinc-100 px-2.5 py-0.5 text-[10px] font-semibold text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                        {nota.tag}
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onFixarNota(nota.id)}
                          title={nota.fixada ? "Desafixar" : "Fixar no topo"}
                          className={cn(
                            "rounded-full p-1.5 transition",
                            nota.fixada
                              ? "bg-zinc-950 text-white dark:bg-white dark:text-zinc-950"
                              : "text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                          )}
                        >
                          <Pin className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onExcluirNota(nota.id)}
                          title="Excluir nota"
                          className="rounded-full p-1.5 text-zinc-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/10"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                    <h3 className="mt-2.5 text-sm font-semibold text-zinc-950 dark:text-white">
                      {nota.titulo}
                    </h3>
                    {nota.conteudo && (
                      <p className="mt-1 text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
                        {nota.conteudo}
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
