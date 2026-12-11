"use client";

import { useMemo } from "react";
import { motion } from "framer-motion";
import {
  AlertCircle,
  ArrowDownLeft,
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Check,
  DollarSign,
  Mic,
  Newspaper,
  Sparkles,
  TrendingUp,
  Wallet,
} from "lucide-react";
import type { Demanda, FiltroEscopo, Profile, Transacao } from "@/types/finance";
import type {
  CotacoesTempoRealResponse,
  RadarExecutivoData,
} from "@/types/radar";
import {
  addDaysISO,
  cn,
  formatBRL,
  formatBRLCompact,
  formatDateShortBR,
  getTodayISO,
  isDueToday,
  isOverdue,
} from "@/lib/format";

interface DashboardViewProps {
  profile: Profile;
  escopoAtivo: FiltroEscopo;
  saldoInicialAtivo: number;
  transacoes: Transacao[];
  demandas: Demanda[];
  radarDados: RadarExecutivoData | null;
  cotacoesAoVivo: CotacoesTempoRealResponse | null;
  onDarBaixa: (id: string) => void;
  onPerguntaRapida: (pergunta: string) => void;
  onAbrirManual: () => void;
  onAbrirRadar: () => void;
}

function getSaudacao(): { saudacao: string; dataFormatada: string } {
  const agora = new Date();
  const hora = agora.getHours();
  const saudacao =
    hora < 12 ? "Bom dia" : hora < 18 ? "Boa tarde" : "Boa noite";
  const dataFormatada = new Intl.DateTimeFormat("pt-BR", {
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(agora);
  return {
    saudacao,
    dataFormatada:
      dataFormatada.charAt(0).toUpperCase() + dataFormatada.slice(1),
  };
}

export function DashboardView({
  profile,
  escopoAtivo,
  saldoInicialAtivo,
  transacoes,
  demandas,
  radarDados,
  cotacoesAoVivo,
  onDarBaixa,
  onPerguntaRapida,
  onAbrirManual,
  onAbrirRadar,
}: DashboardViewProps) {
  const hoje = getTodayISO();
  const em7Dias = addDaysISO(hoje, 7);
  const mesAtual = hoje.slice(0, 7);

  const metrics = useMemo(() => {
    let receitasPagas = 0;
    let despesasPagas = 0;
    let aPagar7Dias = 0;
    let aReceberTotal = 0;
    let aReceber7Dias = 0;
    let receitasMes = 0;
    let despesasMes = 0;
    let custosFixosMes = 0;

    for (const t of transacoes) {
      const val = Number(t.valor) || 0;
      if (t.tipo === "receita") {
        if (t.status === "pago") receitasPagas += val;
        else {
          aReceberTotal += val;
          if (t.data_referencia <= em7Dias) aReceber7Dias += val;
        }
        if (t.data_referencia.startsWith(mesAtual)) receitasMes += val;
      } else {
        if (t.status === "pago") despesasPagas += val;
        if (t.status === "pendente" && t.data_referencia <= em7Dias) {
          aPagar7Dias += val;
        }
        if (t.data_referencia.startsWith(mesAtual)) {
          despesasMes += val;
          if (t.natureza_custo === "fixo") custosFixosMes += val;
        }
      }
    }

    const saldoAtual = saldoInicialAtivo + receitasPagas - despesasPagas;
    const lucroMes = receitasMes - despesasMes;
    const baseMensal = custosFixosMes > 0 ? custosFixosMes : despesasMes;
    const diasFolego =
      baseMensal > 0 && saldoAtual > 0
        ? Math.min(999, Math.round((saldoAtual / baseMensal) * 30))
        : null;

    return {
      saldoAtual,
      aPagar7Dias,
      aReceberTotal,
      aReceber7Dias,
      lucroMes,
      receitasMes,
      despesasMes,
      diasFolego,
    };
  }, [transacoes, saldoInicialAtivo, em7Dias, mesAtual]);

  // Contas vencidas ou vencendo hoje
  const contasUrgentes = useMemo(() => {
    return transacoes
      .filter(
        (t) =>
          t.tipo === "despesa" &&
          t.status === "pendente" &&
          (isOverdue(t.data_referencia, t.status) ||
            isDueToday(t.data_referencia, t.status))
      )
      .sort((a, b) => a.data_referencia.localeCompare(b.data_referencia));
  }, [transacoes]);

  // Dados dos últimos 30 dias agrupados em 6 blocos de 5 dias para um gráfico limpo e legível
  const chartData = useMemo(() => {
    const buckets: {
      label: string;
      entradas: number;
      saidas: number;
    }[] = [];

    for (let i = 5; i >= 0; i--) {
      const endOffset = -i * 5;
      const startOffset = endOffset - 4;
      const startDate = addDaysISO(hoje, startOffset);
      const endDate = addDaysISO(hoje, endOffset);

      let entradas = 0;
      let saidas = 0;

      for (const t of transacoes) {
        if (t.data_referencia >= startDate && t.data_referencia <= endDate) {
          if (t.tipo === "receita") entradas += Number(t.valor) || 0;
          else saidas += Number(t.valor) || 0;
        }
      }

      const [, m, d] = endDate.split("-");
      buckets.push({
        label: i === 0 ? "Hoje" : `${d}/${m}`,
        entradas,
        saidas,
      });
    }

    const maxVal = Math.max(
      1000,
      ...buckets.flatMap((b) => [b.entradas, b.saidas])
    );

    return { buckets, maxVal };
  }, [transacoes, hoje]);

  const totalEntradas30d = chartData.buckets.reduce((s, b) => s + b.entradas, 0);
  const totalSaidas30d = chartData.buckets.reduce((s, b) => s + b.saidas, 0);
  const demandasAbertas = demandas.filter((d) => !d.concluida).length;

  const perguntasSugeridas = [
    "Quanto gastei com fornecedores esse mês?",
    "O que vence hoje?",
    "Como está meu saldo em caixa?",
  ];

  const { saudacao, dataFormatada } = getSaudacao();
  const totalUrgente = contasUrgentes.reduce((s, c) => s + Number(c.valor), 0);
  const prioridadesAlta = demandas.filter(
    (d) => !d.concluida && (d.prioridade === "alta" || d.prazo === hoje)
  ).length;

  const labelEscopo =
    escopoAtivo === "empresa"
      ? profile.nome_empresa
      : escopoAtivo === "pessoal"
        ? "Vida Pessoal"
        : "Consolidado (Empresa + Pessoal)";

  return (
    <div className="space-y-5">
      {/* Briefing do Dia — Visão Executiva em 15 segundos */}
      <section className="rounded-3xl border border-black/[0.06] bg-white p-5 shadow-[0_2px_12px_rgba(15,23,42,0.03)] dark:border-white/[0.08] dark:bg-[#121215]">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <p className="text-[11px] font-medium text-zinc-400 dark:text-zinc-500">
              {dataFormatada} · {labelEscopo}
            </p>
            <h2 className="mt-0.5 text-lg font-semibold tracking-tight text-zinc-950 dark:text-white">
              {saudacao}. Seu resumo de hoje.
            </h2>
          </div>

          {metrics.diasFolego !== null && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 px-3 py-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              Fôlego: ~{metrics.diasFolego} dias
            </span>
          )}
        </div>

        <div className="mt-4 grid grid-cols-3 gap-2 border-t border-black/[0.05] pt-3.5 dark:border-white/[0.06]">
          <div>
            <span className="text-[10px] font-medium uppercase tracking-wider text-zinc-400">
              Crítico hoje
            </span>
            <p
              className={cn(
                "mt-0.5 tabular-nums text-xs font-semibold sm:text-sm",
                contasUrgentes.length > 0
                  ? "text-amber-600 dark:text-amber-400"
                  : "text-emerald-600 dark:text-emerald-400"
              )}
            >
              {contasUrgentes.length > 0
                ? formatBRLCompact(totalUrgente)
                : "Tudo em dia"}
            </p>
          </div>
          <div>
            <span className="text-[10px] font-medium uppercase tracking-wider text-zinc-400">
              Entra em 7d
            </span>
            <p className="mt-0.5 tabular-nums text-xs font-semibold text-zinc-900 dark:text-zinc-100 sm:text-sm">
              {formatBRLCompact(metrics.aReceber7Dias)}
            </p>
          </div>
          <div>
            <span className="text-[10px] font-medium uppercase tracking-wider text-zinc-400">
              Prioridades
            </span>
            <p className="mt-0.5 tabular-nums text-xs font-semibold text-zinc-900 dark:text-zinc-100 sm:text-sm">
              {prioridadesAlta === 0
                ? `${demandasAbertas} aberta(s)`
                : `${prioridadesAlta} urgente(s)`}
            </p>
          </div>
        </div>
      </section>

      {/* Destaque Dólar Comercial em Tempo Real */}
      {cotacoesAoVivo?.dolar && (
        <section
          onClick={onAbrirRadar}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") onAbrirRadar();
          }}
          className="group cursor-pointer rounded-3xl border border-black/[0.07] bg-zinc-950 p-4 text-white shadow-[0_14px_34px_rgba(15,23,42,0.14)] transition active:scale-[0.99] dark:border-white/[0.1] dark:bg-[#141418]"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-2xl bg-white/10 text-emerald-400">
                <DollarSign className="h-4 w-4" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold tracking-tight text-white">
                    Dólar Comercial
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-medium text-emerald-400">
                    <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
                    Ao vivo · {cotacoesAoVivo.dolar.atualizadoHora}
                  </span>
                </div>
                <p className="mt-0.5 text-[11px] text-zinc-400">
                  Mín {cotacoesAoVivo.dolar.minima} · Máx{" "}
                  {cotacoesAoVivo.dolar.maxima}
                </p>
              </div>
            </div>

            <div className="text-right">
              <p className="tabular-nums text-2xl font-semibold tracking-tight text-white">
                {cotacoesAoVivo.dolar.valorFormatado}
              </p>
              <span
                className={cn(
                  "inline-flex items-center justify-end gap-0.5 tabular-nums text-[11px] font-semibold",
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
                {cotacoesAoVivo.dolar.variacaoPct.toFixed(2).replace(".", ",")}%
              </span>
            </div>
          </div>

          {/* Outras cotações discretas na base */}
          {cotacoesAoVivo.cotacoes.length > 1 && (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-2.5 text-[11px] text-zinc-400">
              <div className="flex flex-wrap items-center gap-3">
                {cotacoesAoVivo.cotacoes
                  .filter((c) => c.simbolo !== "USD")
                  .map((c) => (
                    <span key={c.simbolo} className="inline-flex items-center gap-1">
                      <span>{c.nome}</span>
                      <strong className="tabular-nums text-zinc-100">
                        {c.valor}
                      </strong>
                    </span>
                  ))}
              </div>
              <span className="inline-flex items-center gap-1 font-medium text-zinc-300 group-hover:text-white">
                Notícias
                <ArrowRight className="h-3 w-3" />
              </span>
            </div>
          )}
        </section>
      )}

      {/* Banner discreto de urgência (contas atrasadas ou vencendo hoje) */}
      {contasUrgentes.length > 0 && (
        <motion.section
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-2xl border border-amber-500/25 bg-amber-50/80 p-3.5 dark:border-amber-400/20 dark:bg-amber-500/[0.08]"
        >
          <div className="mb-2.5 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-semibold tracking-tight text-amber-800 dark:text-amber-300">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>
                {contasUrgentes.length === 1
                  ? "1 conta precisa de atenção imediata"
                  : `${contasUrgentes.length} contas vencem hoje ou estão atrasadas`}
              </span>
            </div>
          </div>

          <div className="space-y-2">
            {contasUrgentes.slice(0, 3).map((conta) => {
              const atrasada = isOverdue(conta.data_referencia, conta.status);
              return (
                <div
                  key={conta.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-black/[0.05] bg-white/90 px-3 py-2.5 dark:border-white/[0.07] dark:bg-zinc-900/80"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-zinc-900 dark:text-zinc-100">
                      {conta.titulo}
                    </p>
                    <div className="mt-0.5 flex items-center gap-2 text-xs">
                      <span
                        className={cn(
                          "font-medium",
                          atrasada
                            ? "text-rose-600 dark:text-rose-400"
                            : "text-amber-600 dark:text-amber-400"
                        )}
                      >
                        {atrasada
                          ? `Vencida (${formatDateShortBR(conta.data_referencia)})`
                          : "Vence hoje"}
                      </span>
                      <span className="text-zinc-300 dark:text-zinc-700">•</span>
                      <span className="tabular-nums font-semibold text-zinc-800 dark:text-zinc-200">
                        {formatBRL(conta.valor)}
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onDarBaixa(conta.id)}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-zinc-900 px-3 py-1.5 text-xs font-medium text-white transition active:scale-95 hover:bg-zinc-800 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200"
                  >
                    <Check className="h-3.5 w-3.5" />
                    Dar baixa
                  </button>
                </div>
              );
            })}
          </div>
        </motion.section>
      )}

      {/* Cards de Resumo (Visão em 3 segundos) */}
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {/* Saldo Atual em Caixa — Card principal */}
        <div className="col-span-2 rounded-3xl border border-black/[0.06] bg-white p-5 shadow-[0_2px_12px_rgba(15,23,42,0.03)] dark:border-white/[0.08] dark:bg-[#121215] sm:col-span-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
              Saldo Atual em Caixa
            </span>
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
              <Wallet className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 tabular-nums text-3xl font-semibold tracking-tight text-zinc-950 dark:text-white">
            {formatBRL(metrics.saldoAtual)}
          </p>
          <div className="mt-3 flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400">
            <span>{demandasAbertas} pendência(s) aberta(s)</span>
            <button
              type="button"
              onClick={onAbrirManual}
              className="font-medium text-zinc-900 underline-offset-4 hover:underline dark:text-zinc-200"
            >
              + Lançar manual
            </button>
          </div>
        </div>

        {/* Total a Pagar (7 dias) */}
        <div className="rounded-3xl border border-black/[0.06] bg-white p-4 shadow-[0_2px_12px_rgba(15,23,42,0.03)] dark:border-white/[0.08] dark:bg-[#121215]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
              A Pagar (7d)
            </span>
            <ArrowUpRight className="h-4 w-4 text-rose-500" />
          </div>
          <p className="mt-3 tabular-nums text-xl font-semibold tracking-tight text-zinc-950 dark:text-white">
            {formatBRLCompact(metrics.aPagar7Dias)}
          </p>
          <p className="mt-1 text-[11px] text-zinc-400 dark:text-zinc-500">
            Próximos 7 dias
          </p>
        </div>

        {/* Total a Receber */}
        <div className="rounded-3xl border border-black/[0.06] bg-white p-4 shadow-[0_2px_12px_rgba(15,23,42,0.03)] dark:border-white/[0.08] dark:bg-[#121215]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
              A Receber
            </span>
            <ArrowDownLeft className="h-4 w-4 text-emerald-500" />
          </div>
          <p className="mt-3 tabular-nums text-xl font-semibold tracking-tight text-zinc-950 dark:text-white">
            {formatBRLCompact(metrics.aReceberTotal)}
          </p>
          <p className="mt-1 text-[11px] text-zinc-400 dark:text-zinc-500">
            Entradas previstas
          </p>
        </div>

        {/* Lucro Líquido do Mês (banner full-width em mobile, 4 cols em desktop ou integrado) */}
        <div className="col-span-2 flex items-center justify-between rounded-2xl border border-black/[0.06] bg-white px-5 py-3.5 shadow-[0_2px_12px_rgba(15,23,42,0.03)] dark:border-white/[0.08] dark:bg-[#121215] sm:col-span-4">
          <div className="flex items-center gap-3">
            <div
              className={cn(
                "flex h-9 w-9 items-center justify-center rounded-xl",
                metrics.lucroMes >= 0
                  ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                  : "bg-rose-500/10 text-rose-600 dark:text-rose-400"
              )}
            >
              <TrendingUp className="h-4 w-4" />
            </div>
            <div>
              <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                Lucro Líquido do Mês
              </p>
              <p className="text-[11px] text-zinc-400 dark:text-zinc-500">
                Entradas {formatBRLCompact(metrics.receitasMes)} − Saídas{" "}
                {formatBRLCompact(metrics.despesasMes)}
              </p>
            </div>
          </div>
          <p
            className={cn(
              "tabular-nums text-lg font-semibold tracking-tight",
              metrics.lucroMes >= 0
                ? "text-emerald-600 dark:text-emerald-400"
                : "text-rose-600 dark:text-rose-400"
            )}
          >
            {metrics.lucroMes >= 0 ? "+" : ""}
            {formatBRL(metrics.lucroMes)}
          </p>
        </div>
      </section>

      {/* Gráfico Minimalista: Entradas vs Saídas (Últimos 30 dias) */}
      <section className="rounded-3xl border border-black/[0.06] bg-white p-5 shadow-[0_2px_12px_rgba(15,23,42,0.03)] dark:border-white/[0.08] dark:bg-[#121215]">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
              Entradas vs. Saídas
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Últimos 30 dias
            </p>
          </div>
          <div className="flex items-center gap-4 text-xs">
            <div className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              <span className="text-zinc-500 dark:text-zinc-400">Entradas</span>
              <span className="tabular-nums font-semibold text-zinc-900 dark:text-zinc-100">
                {formatBRLCompact(totalEntradas30d)}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-zinc-900 dark:bg-zinc-400" />
              <span className="text-zinc-500 dark:text-zinc-400">Saídas</span>
              <span className="tabular-nums font-semibold text-zinc-900 dark:text-zinc-100">
                {formatBRLCompact(totalSaidas30d)}
              </span>
            </div>
          </div>
        </div>

        <div className="grid h-40 grid-cols-6 items-end gap-2.5 pt-2 sm:gap-4">
          {chartData.buckets.map((bucket) => {
            const hEntrada = Math.max(
              6,
              Math.round((bucket.entradas / chartData.maxVal) * 100)
            );
            const hSaida = Math.max(
              6,
              Math.round((bucket.saidas / chartData.maxVal) * 100)
            );
            return (
              <div
                key={bucket.label}
                className="group flex h-full flex-col items-center justify-end gap-2"
              >
                <div className="flex h-full w-full items-end justify-center gap-1.5">
                  <motion.div
                    initial={{ height: 0 }}
                    animate={{ height: `${hEntrada}%` }}
                    transition={{ duration: 0.45, ease: "easeOut" }}
                    title={`Entradas: ${formatBRL(bucket.entradas)}`}
                    className="w-3 rounded-t-md bg-emerald-500/90 transition-opacity group-hover:opacity-100 sm:w-4"
                  />
                  <motion.div
                    initial={{ height: 0 }}
                    animate={{ height: `${hSaida}%` }}
                    transition={{ duration: 0.45, ease: "easeOut", delay: 0.05 }}
                    title={`Saídas: ${formatBRL(bucket.saidas)}`}
                    className="w-3 rounded-t-md bg-zinc-900/80 transition-opacity group-hover:opacity-100 dark:bg-zinc-400/80 sm:w-4"
                  />
                </div>
                <span className="text-[11px] font-medium text-zinc-400 dark:text-zinc-500">
                  {bucket.label}
                </span>
              </div>
            );
          })}
        </div>
      </section>

      {/* Pergunte ao Caixa — Atalhos de Consulta por Voz */}
      <section className="rounded-3xl border border-black/[0.06] bg-white p-5 shadow-[0_2px_12px_rgba(15,23,42,0.03)] dark:border-white/[0.08] dark:bg-[#121215]">
        <div className="mb-3 flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-full bg-zinc-900 text-white dark:bg-white dark:text-zinc-950">
            <Sparkles className="h-3.5 w-3.5" />
          </div>
          <div>
            <h2 className="text-sm font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
              Pergunte ao Caixa
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Toque em uma pergunta ou use o microfone abaixo
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {perguntasSugeridas.map((pergunta) => (
            <button
              key={pergunta}
              type="button"
              onClick={() => onPerguntaRapida(pergunta)}
              className="inline-flex items-center gap-1.5 rounded-full border border-black/[0.08] bg-zinc-50 px-3.5 py-2 text-xs font-medium text-zinc-700 transition hover:bg-zinc-100 active:scale-[0.98] dark:border-white/[0.08] dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              <Mic className="h-3 w-3 text-zinc-400" />
              {pergunta}
            </button>
          ))}
        </div>
      </section>

      {/* Radar Executivo compacto (Cotações + Manchete principal) */}
      <section className="rounded-3xl border border-black/[0.06] bg-white p-5 shadow-[0_2px_12px_rgba(15,23,42,0.03)] dark:border-white/[0.08] dark:bg-[#121215]">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="flex h-7 w-7 items-center justify-center rounded-full bg-zinc-100 text-zinc-900 dark:bg-zinc-800 dark:text-zinc-100">
              <Newspaper className="h-3.5 w-3.5" />
            </div>
            <div>
              <h2 className="text-sm font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
                Radar de Mercado
              </h2>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                Cotações ao vivo e notícias curadas
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onAbrirRadar}
            className="touch-manipulation inline-flex items-center gap-1 rounded-full bg-zinc-950 px-3 py-1.5 text-[11px] font-semibold text-white transition active:scale-95 hover:bg-zinc-800 dark:bg-white dark:text-zinc-950"
          >
            Abrir Radar
            <ArrowRight className="h-3 w-3" />
          </button>
        </div>

        {radarDados ? (
          <div className="mt-4 space-y-3">
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {radarDados.cotacoes.map((cot) => (
                <div
                  key={cot.simbolo}
                  className="rounded-2xl bg-zinc-50 px-3 py-2 dark:bg-zinc-900/70"
                >
                  <span className="text-[10px] font-medium text-zinc-400">
                    {cot.nome}
                  </span>
                  <p className="mt-0.5 tabular-nums text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                    {cot.valor}
                  </p>
                </div>
              ))}
            </div>

            {radarDados.noticias[0] && (
              <button
                type="button"
                onClick={onAbrirRadar}
                className="w-full rounded-2xl border border-black/[0.05] bg-zinc-50/70 p-3 text-left transition hover:bg-zinc-100/70 dark:border-white/[0.06] dark:bg-zinc-900/50 dark:hover:bg-zinc-900"
              >
                <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                  Destaque · {radarDados.noticias[0].categoria}
                </span>
                <p className="mt-0.5 line-clamp-2 text-xs font-medium text-zinc-900 dark:text-zinc-100">
                  {radarDados.noticias[0].titulo}
                </p>
              </button>
            )}
          </div>
        ) : (
          <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {[1, 2, 3, 4].map((i) => (
              <div
                key={i}
                className="h-12 animate-pulse rounded-2xl bg-zinc-100 dark:bg-zinc-900"
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
