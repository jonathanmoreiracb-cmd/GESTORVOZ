"use client";

import { AnimatePresence, motion } from "framer-motion";
import {
  BookOpen,
  CheckSquare,
  LayoutDashboard,
  Mic,
  Receipt,
  Smartphone,
  Sparkles,
  X,
} from "lucide-react";

interface ManualModalProps {
  aberto: boolean;
  onFechar: () => void;
  onTestarComando?: (comando: string) => void;
}

const EXEMPLOS_COMANDOS = [
  {
    titulo: "Despesa paga",
    frase: "Paguei 350 reais de internet hoje no Pix",
  },
  {
    titulo: "Venda / Receita",
    frase: "Vendi 4.800 reais para a Clínica Aura no cartão de crédito",
  },
  {
    titulo: "Conta futura",
    frase: "Preciso pagar 2.500 de fornecedor sexta-feira no boleto",
  },
  {
    titulo: "Demanda operacional",
    frase: "Lembrar de cobrar a nota fiscal do fornecedor Prime amanhã",
  },
  {
    titulo: "Multi-intenção (tudo junto)",
    frase:
      "Paguei 300 reais de internet hoje, vendi 1.500 no crédito e preciso pagar 2.000 de fornecedor sexta-feira",
  },
];

const EXEMPLOS_PERGUNTAS = [
  "Quanto gastei com fornecedores esse mês?",
  "O que vence hoje?",
  "O que vence amanhã?",
  "Como está meu saldo em caixa?",
];

export function ManualModal({
  aberto,
  onFechar,
  onTestarComando,
}: ManualModalProps) {
  function dispararExemplo(frase: string) {
    if (!onTestarComando) return;
    onFechar();
    onTestarComando(frase);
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
            className="fixed inset-0 bg-black/45 backdrop-blur-xs"
          />

          <motion.div
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{ type: "spring", stiffness: 340, damping: 32 }}
            onClick={(e) => e.stopPropagation()}
            className="relative z-10 flex max-h-[90dvh] w-full max-w-xl flex-col rounded-t-[28px] border border-black/[0.08] bg-white shadow-2xl dark:border-white/[0.1] dark:bg-[#121215] sm:rounded-[28px]"
          >
            {/* Alça mobile */}
            <div className="mx-auto mt-2.5 h-1 w-10 rounded-full bg-zinc-200 dark:bg-zinc-700 sm:hidden" />

            {/* Header */}
            <div className="flex items-center justify-between gap-3 border-b border-black/[0.06] px-5 py-4 dark:border-white/[0.08]">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-zinc-950 text-white dark:bg-white dark:text-zinc-950">
                  <BookOpen className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="text-base font-semibold tracking-tight text-zinc-950 dark:text-white">
                    Manual Rápido — GestorVoz
                  </h3>
                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                    Como operar seu financeiro por voz em segundos
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={onFechar}
                aria-label="Fechar manual"
                className="touch-manipulation rounded-full p-2 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Conteúdo rolável */}
            <div className="pb-safe flex-1 space-y-6 overflow-y-auto px-5 py-5 text-xs leading-relaxed text-zinc-600 dark:text-zinc-300">
              {/* 1. Primeiros Passos */}
              <section className="space-y-2.5">
                <h4 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-zinc-950 dark:text-white">
                  <Smartphone className="h-3.5 w-3.5" />
                  1. Primeiros Passos &amp; App no Celular
                </h4>
                <div className="space-y-2 rounded-2xl border border-black/[0.06] bg-zinc-50/80 p-3.5 dark:border-white/[0.07] dark:bg-zinc-900/60">
                  <p>
                    <strong className="text-zinc-900 dark:text-white">
                      Configure seu saldo inicial:
                    </strong>{" "}
                    toque no ícone de ajustes no topo do app, informe o nome da
                    empresa e o saldo atual em caixa.
                  </p>
                  <p>
                    <strong className="text-zinc-900 dark:text-white">
                      iPhone (Safari):
                    </strong>{" "}
                    toque em <em>Compartilhar</em> →{" "}
                    <em>Adicionar à Tela de Início</em>.
                  </p>
                  <p>
                    <strong className="text-zinc-900 dark:text-white">
                      Android (Chrome):
                    </strong>{" "}
                    toque nos <em>3 pontinhos</em> → <em>Instalar aplicativo</em>
                    .
                  </p>
                </div>
              </section>

              {/* 2. Comandos de Voz */}
              <section className="space-y-2.5">
                <h4 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-zinc-950 dark:text-white">
                  <Mic className="h-3.5 w-3.5" />
                  2. O que falar no Botão Central de Voz
                </h4>
                <p className="text-zinc-500 dark:text-zinc-400">
                  Toque no microfone na barra inferior, fale naturalmente e
                  aguarde 1 segundo ao terminar. A gaveta de confirmação abre
                  pronta para salvar em 1 toque (com edição inline se precisar).
                </p>

                <div className="space-y-2">
                  {EXEMPLOS_COMANDOS.map((ex) => (
                    <div
                      key={ex.titulo}
                      className="flex items-start justify-between gap-3 rounded-2xl border border-black/[0.06] bg-zinc-50/80 p-3 dark:border-white/[0.07] dark:bg-zinc-900/60"
                    >
                      <div className="min-w-0">
                        <span className="text-[10px] font-semibold uppercase tracking-wide text-zinc-400">
                          {ex.titulo}
                        </span>
                        <p className="mt-0.5 text-xs font-medium text-zinc-900 dark:text-zinc-100">
                          &ldquo;{ex.frase}&rdquo;
                        </p>
                      </div>
                      {onTestarComando && (
                        <button
                          type="button"
                          onClick={() => dispararExemplo(ex.frase)}
                          className="touch-manipulation shrink-0 rounded-full bg-zinc-950 px-3 py-1.5 text-[10px] font-semibold text-white transition active:scale-95 hover:bg-zinc-800 dark:bg-white dark:text-zinc-950"
                        >
                          Testar
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </section>

              {/* 3. Pergunte ao Caixa */}
              <section className="space-y-2.5">
                <h4 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-zinc-950 dark:text-white">
                  <Sparkles className="h-3.5 w-3.5" />
                  3. Pergunte ao Caixa
                </h4>
                <p className="text-zinc-500 dark:text-zinc-400">
                  Use o mesmo microfone para consultar seus números reais em
                  tempo real:
                </p>
                <div className="flex flex-wrap gap-2">
                  {EXEMPLOS_PERGUNTAS.map((pergunta) => (
                    <button
                      key={pergunta}
                      type="button"
                      onClick={() => dispararExemplo(pergunta)}
                      disabled={!onTestarComando}
                      className="rounded-full border border-black/[0.08] bg-white px-3 py-1.5 text-[11px] font-medium text-zinc-700 transition hover:bg-zinc-100 disabled:cursor-default dark:border-white/[0.08] dark:bg-zinc-900 dark:text-zinc-300"
                    >
                      &ldquo;{pergunta}&rdquo;
                    </button>
                  ))}
                </div>
              </section>

              {/* 4. Os 4 Módulos */}
              <section className="space-y-2.5">
                <h4 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-zinc-950 dark:text-white">
                  <LayoutDashboard className="h-3.5 w-3.5" />
                  4. Os 4 Módulos do Sistema
                </h4>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <div className="rounded-2xl border border-black/[0.06] bg-zinc-50/80 p-3 dark:border-white/[0.07] dark:bg-zinc-900/60">
                    <p className="font-semibold text-zinc-900 dark:text-white">
                      Início (Visão em 3s)
                    </p>
                    <p className="mt-0.5 text-[11px] text-zinc-500 dark:text-zinc-400">
                      Saldo em caixa, a pagar (7d), a receber, lucro do mês,
                      gráfico 30d e baixa em 1 toque.
                    </p>
                  </div>
                  <div className="rounded-2xl border border-black/[0.06] bg-zinc-50/80 p-3 dark:border-white/[0.07] dark:bg-zinc-900/60">
                    <p className="font-semibold text-zinc-900 dark:text-white">
                      Fluxo de Caixa
                    </p>
                    <p className="mt-0.5 text-[11px] text-zinc-500 dark:text-zinc-400">
                      Extrato cronológico com filtros rápidos e botão{" "}
                      <strong>+ Novo</strong> para digitação silenciosa.
                    </p>
                  </div>
                  <div className="rounded-2xl border border-black/[0.06] bg-zinc-50/80 p-3 dark:border-white/[0.07] dark:bg-zinc-900/60">
                    <p className="flex items-center gap-1.5 font-semibold text-zinc-900 dark:text-white">
                      <Receipt className="h-3.5 w-3.5" /> Contas &amp; Custos
                    </p>
                    <p className="mt-0.5 text-[11px] text-zinc-500 dark:text-zinc-400">
                      Custos Fixos vs. Variáveis com status visual (Verde =
                      Pago, Âmbar = Em breve, Vermelho = Vencido).
                    </p>
                  </div>
                  <div className="rounded-2xl border border-black/[0.06] bg-zinc-50/80 p-3 dark:border-white/[0.07] dark:bg-zinc-900/60">
                    <p className="flex items-center gap-1.5 font-semibold text-zinc-900 dark:text-white">
                      <CheckSquare className="h-3.5 w-3.5" /> Demandas
                    </p>
                    <p className="mt-0.5 text-[11px] text-zinc-500 dark:text-zinc-400">
                      Checklist rápido de cobranças e tarefas operacionais com
                      prioridade e prazo.
                    </p>
                  </div>
                </div>
              </section>

              {/* 5. Rotina 30 segundos */}
              <section className="rounded-2xl border border-black/[0.06] bg-zinc-950 p-4 text-zinc-200 dark:border-white/[0.1] dark:bg-zinc-900">
                <p className="text-xs font-semibold text-white">
                  Rotina Executiva (30 segundos/dia)
                </p>
                <p className="mt-1 text-[11px] text-zinc-400">
                  Ao longo do dia, dite cada pagamento, venda ou cobrança na
                  hora. Toda manhã, abra o <strong>Início</strong>, dê baixa no
                  que vence hoje e acompanhe seu saldo real.
                </p>
              </section>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
