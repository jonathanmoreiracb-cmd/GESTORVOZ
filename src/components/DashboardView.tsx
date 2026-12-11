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
  Sparkles,
  TrendingUp,
  Wallet,
} from "lucide-react";
import type { Demanda, FiltroEscopo, Profile, Transacao } from "@/types/finance";
import type { CotacoesTempoRealResponse } from "@/types/radar";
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

  // Últimos 5 lançamentos para o painel desktop
  const ultimosLancamentos = useMemo(() => {
    return [...transacoes]
      .sort((a, b) => b.data_referencia.localeCompare(a.data_referencia))
      .slice(0, 5);
  }, [transacoes]);

  // Dados dos últimos 30 dias agrupados em 6 blocos de 5 dias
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
      {/* LINHA 1 — Bento Topo: Briefing do Dia (7 cols) + Dólar Comercial Ao Vivo (5 cols) */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Briefing do Dia */}
        <section
          className={cn(
            "flex flex-col justify-between rounded-3xl border border-black/[0.06] bg-white p-5 shadow-[0_2px_12px_rgba(15,23,42,0.03)] dark:border-white/[0.08] dark:bg-[#121215]",
            cotacoesAoVivo?.dolar ? "lg:col-span-7" : "lg:col-span-12"
          )}
        >
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <p className="text-[11px] font-medium text-zinc-400 dark:text-zinc-500">
                {dataFormatada} · {labelEscopo}
              </p>
              <h2 className="mt-0.5 text-xl font-semibold tracking-tight text-zinc-950 dark:text-white">
                {saudacao}. Seu resumo de hoje.
              </h2>
            </div>

            {metrics.diasFolego !== null && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-500/10 px-3 py-1 text-[11px] font-semibold text-sky-700 dark:text-sky-300">
                <span className="h-1.5 w-1.5 rounded-full bg-sky-500" />
                Fôlego: ~{metrics.diasFolego} dias
              </span>
            )}
          </div>

          <div className="mt-5 grid grid-cols-3 gap-3 border-t border-black/[0.05] pt-4 dark:border-white/[0.06]">
            <div>
              <span className="text-[10px] font-medium uppercase tracking-wider text-zinc-400">
                Crítico hoje
              </span>
              <p
                className={cn(
                  "mt-0.5 tabular-nums text-sm font-semibold sm:text-base",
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
              <p className="mt-0.5 tabular-nums text-sm font-semibold text-zinc-900 dark:text-zinc-100 sm:text-base">
                {formatBRLCompact(metrics.aReceber7Dias)}
              </p>
            </div>
            <div>
              <span className="text-[10px] font-medium uppercase tracking-wider text-zinc-400">
                Prioridades
              </span>
              <p className="mt-0.5 tabular-nums text-sm font-semibold text-zinc-900 dark:text-zinc-100 sm:text-base">
                {prioridadesAlta === 0
                  ? `${demandasAbertas} aberta(s)`
                  : `${prioridadesAlta} urgente(s)`}
              </p>
            </div>
          </div>
        </section>

        {/* Card Preto Destaque: Dólar Comercial Ao Vivo (com glow azul sutil da logo) */}
        {cotacoesAoVivo?.dolar && (
          <section
            onClick={onAbrirRadar}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") onAbrirRadar();
            }}
            className="group relative flex cursor-pointer flex-col justify-between overflow-hidden rounded-3xl border border-sky-500/20 bg-[#0b0d14] p-5 text-white shadow-[0_14px_34px_rgba(2,132,199,0.14)] transition hover:border-sky-400/35 active:scale-[0.99] lg:col-span-5"
          >
            {/* Glow radial sutil inspirado na logo */}
            <div className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-sky-500/20 blur-3xl transition group-hover:bg-sky-400/25" />

            <div className="relative flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-2xl bg-sky-500/15 text-sky-400 ring-1 ring-sky-400/25">
                  <DollarSign className="h-4 w-4" />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-semibold tracking-tight text-white">
                      Dólar Comercial
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-sky-500/15 px-2 py-0.5 text-[10px] font-medium text-sky-300">
                      <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-sky-400" />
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
                <p className="tabular-nums text-2xl font-semibold tracking-tight text-white sm:text-3xl">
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
                  {cotacoesAoVivo.dolar.variacaoPct
                    .toFixed(2)
                    .replace(".", ",")}
                  %
                </span>
              </div>
            </div>

            {cotacoesAoVivo.cotacoes.length > 1 && (
              <div className="relative mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3 text-[11px] text-zinc-400">
                <div className="flex flex-wrap items-center gap-3">
                  {cotacoesAoVivo.cotacoes
                    .filter((c) => c.simbolo !== "USD")
                    .map((c) => (
                      <span
                        key={c.simbolo}
                        className="inline-flex items-center gap-1"
                      >
                        <span>{c.nome}</span>
                        <strong className="tabular-nums text-zinc-100">
                          {c.valor}
                        </strong>
                      </span>
                    ))}
                </div>
                <span className="inline-flex items-center gap-1 font-medium text-sky-300 group-hover:text-sky-200">
                  Notícias
                  <ArrowRight className="h-3 w-3" />
                </span>
              </div>
            )}
          </section>
        )}
      </div>

      {/* LINHA 2 — 4 KPIs Executivos em largura total no Desktop */}
      <section className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        {/* Saldo Atual em Caixa */}
        <div className="col-span-2 rounded-3xl border border-sky-500/20 bg-white p-5 shadow-[0_2px_14px_rgba(14,165,233,0.06)] dark:border-sky-400/15 dark:bg-[#121215] lg:col-span-1">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
              Saldo em Caixa
            </span>
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-sky-500/10 text-sky-600 dark:text-sky-400">
              <Wallet className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 tabular-nums text-2xl font-semibold tracking-tight text-zinc-950 dark:text-white xl:text-3xl">
            {formatBRL(metrics.saldoAtual)}
          </p>
          <div className="mt-2.5 flex items-center justify-between text-[11px] text-zinc-500 dark:text-zinc-400">
            <span>{demandasAbertas} pendência(s)</span>
            <button
              type="button"
              onClick={onAbrirManual}
              className="font-semibold text-sky-600 hover:underline dark:text-sky-400"
            >
              + Lançar
            </button>
          </div>
        </div>

        {/* A Pagar (7 dias) */}
        <div className="rounded-3xl border border-black/[0.06] bg-white p-5 shadow-[0_2px_12px_rgba(15,23,42,0.03)] dark:border-white/[0.08] dark:bg-[#121215]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
              A Pagar (7d)
            </span>
            <ArrowUpRight className="h-4 w-4 text-rose-500" />
          </div>
          <p className="mt-3 tabular-nums text-xl font-semibold tracking-tight text-zinc-950 dark:text-white xl:text-2xl">
            {formatBRLCompact(metrics.aPagar7Dias)}
          </p>
          <p className="mt-2 text-[11px] text-zinc-400 dark:text-zinc-500">
            Próximos 7 dias
          </p>
        </div>

        {/* A Receber */}
        <div className="rounded-3xl border border-black/[0.06] bg-white p-5 shadow-[0_2px_12px_rgba(15,23,42,0.03)] dark:border-white/[0.08] dark:bg-[#121215]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
              A Receber
            </span>
            <ArrowDownLeft className="h-4 w-4 text-emerald-500" />
          </div>
          <p className="mt-3 tabular-nums text-xl font-semibold tracking-tight text-zinc-950 dark:text-white xl:text-2xl">
            {formatBRLCompact(metrics.aReceberTotal)}
          </p>
          <p className="mt-2 text-[11px] text-zinc-400 dark:text-zinc-500">
            Entradas previstas
          </p>
        </div>

        {/* Lucro Líquido do Mês */}
        <div className="col-span-2 rounded-3xl border border-black/[0.06] bg-white p-5 shadow-[0_2px_12px_rgba(15,23,42,0.03)] dark:border-white/[0.08] dark:bg-[#121215] lg:col-span-1">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
              Lucro do Mês
            </span>
            <TrendingUp
              className={cn(
                "h-4 w-4",
                metrics.lucroMes >= 0 ? "text-emerald-500" : "text-rose-500"
              )}
            />
          </div>
          <p
            className={cn(
              "mt-3 tabular-nums text-xl font-semibold tracking-tight xl:text-2xl",
              metrics.lucroMes >= 0
                ? "text-emerald-600 dark:text-emerald-400"
                : "text-rose-600 dark:text-rose-400"
            )}
          >
            {metrics.lucroMes >= 0 ? "+" : ""}
            {formatBRLCompact(metrics.lucroMes)}
          </p>
          <p className="mt-2 truncate text-[11px] text-zinc-400 dark:text-zinc-500">
            {formatBRLCompact(metrics.receitasMes)} −{" "}
            {formatBRLCompact(metrics.despesasMes)}
          </p>
        </div>
      </section>

      {/* LINHA 3 — Bento Principal: Gráfico + Últimos Lançamentos (7 cols) | Urgências + Pergunte ao Caixa (5 cols) */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Coluna Esquerda */}
        <div className="space-y-5 lg:col-span-7">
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
                  <span className="h-2.5 w-2.5 rounded-full bg-gradient-to-tr from-sky-500 to-blue-600" />
                  <span className="text-zinc-500 dark:text-zinc-400">
                    Entradas
                  </span>
                  <span className="tabular-nums font-semibold text-zinc-900 dark:text-zinc-100">
                    {formatBRLCompact(totalEntradas30d)}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-zinc-900 dark:bg-zinc-500" />
                  <span className="text-zinc-500 dark:text-zinc-400">
                    Saídas
                  </span>
                  <span className="tabular-nums font-semibold text-zinc-900 dark:text-zinc-100">
                    {formatBRLCompact(totalSaidas30d)}
                  </span>
                </div>
              </div>
            </div>

            <div className="grid h-44 grid-cols-6 items-end gap-2.5 pt-2 sm:gap-4 lg:h-52">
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
                        transition={{ duration: 0.4, ease: "easeOut" }}
                        title={`Entradas: ${formatBRL(bucket.entradas)}`}
                        className="w-3.5 rounded-t-lg bg-gradient-to-t from-blue-600 to-sky-400 sm:w-5"
                      />
                      <motion.div
                        initial={{ height: 0 }}
                        animate={{ height: `${hSaida}%` }}
                        transition={{
                          duration: 0.4,
                          ease: "easeOut",
                          delay: 0.05,
                        }}
                        title={`Saídas: ${formatBRL(bucket.saidas)}`}
                        className="w-3.5 rounded-t-lg bg-zinc-900/80 dark:bg-zinc-600/80 sm:w-5"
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

          {/* Últimos Lançamentos (visível no desktop para preencher com informação útil) */}
          <section className="hidden rounded-3xl border border-black/[0.06] bg-white p-5 shadow-[0_2px_12px_rgba(15,23,42,0.03)] dark:border-white/[0.08] dark:bg-[#121215] lg:block">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
                Movimentações Recentes
              </h3>
              <button
                type="button"
                onClick={onAbrirManual}
                className="text-xs font-medium text-sky-600 hover:underline dark:text-sky-400"
              >
                + Novo lançamento
              </button>
            </div>

            {ultimosLancamentos.length === 0 ? (
              <p className="py-6 text-center text-xs text-zinc-400">
                Nenhum lançamento neste contexto ainda.
              </p>
            ) : (
              <ul className="divide-y divide-black/[0.05] dark:divide-white/[0.06]">
                {ultimosLancamentos.map((tx) => {
                  const isRec = tx.tipo === "receita";
                  return (
                    <li
                      key={tx.id}
                      className="flex items-center justify-between gap-3 py-2.5"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-xs font-medium text-zinc-900 dark:text-zinc-100">
                          {tx.titulo}
                        </p>
                        <p className="text-[11px] text-zinc-400">
                          {tx.categoria} · {formatDateShortBR(tx.data_referencia)}
                        </p>
                      </div>
                      <span
                        className={cn(
                          "shrink-0 tabular-nums text-xs font-semibold",
                          isRec
                            ? "text-emerald-600 dark:text-emerald-400"
                            : "text-zinc-900 dark:text-zinc-100"
                        )}
                      >
                        {isRec ? "+" : "-"}
                        {formatBRL(tx.valor)}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>

        {/* Coluna Direita */}
        <div className="space-y-5 lg:col-span-5">
          {/* Alerta de Urgência */}
          {contasUrgentes.length > 0 && (
            <motion.section
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              className="rounded-3xl border border-amber-500/25 bg-amber-50/80 p-4 dark:border-amber-400/20 dark:bg-amber-500/[0.08]"
            >
              <div className="mb-3 flex items-center gap-2 text-xs font-semibold tracking-tight text-amber-800 dark:text-amber-300">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>
                  {contasUrgentes.length === 1
                    ? "1 conta precisa de atenção imediata"
                    : `${contasUrgentes.length} contas vencem hoje ou estão atrasadas`}
                </span>
              </div>

              <div className="space-y-2">
                {contasUrgentes.slice(0, 4).map((conta) => {
                  const atrasada = isOverdue(
                    conta.data_referencia,
                    conta.status
                  );
                  return (
                    <div
                      key={conta.id}
                      className="flex items-center justify-between gap-3 rounded-2xl border border-black/[0.05] bg-white/95 px-3.5 py-2.5 dark:border-white/[0.07] dark:bg-zinc-900/85"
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
                          <span className="text-zinc-300 dark:text-zinc-700">
                            •
                          </span>
                          <span className="tabular-nums font-semibold text-zinc-800 dark:text-zinc-200">
                            {formatBRL(conta.valor)}
                          </span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => onDarBaixa(conta.id)}
                        className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-zinc-950 px-3 py-1.5 text-xs font-medium text-white transition active:scale-95 hover:bg-zinc-800 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200"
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

          {/* Pergunte ao Caixa */}
          <section className="rounded-3xl border border-black/[0.06] bg-white p-5 shadow-[0_2px_12px_rgba(15,23,42,0.03)] dark:border-white/[0.08] dark:bg-[#121215]">
            <div className="mb-3.5 flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-sky-500 to-blue-600 text-white shadow-xs">
                <Sparkles className="h-4 w-4" />
              </div>
              <div>
                <h2 className="text-sm font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
                  Pergunte ao Caixa
                </h2>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  Toque em uma pergunta ou use o microfone
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              {perguntasSugeridas.map((pergunta) => (
                <button
                  key={pergunta}
                  type="button"
                  onClick={() => onPerguntaRapida(pergunta)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-black/[0.08] bg-zinc-50 px-3.5 py-2 text-xs font-medium text-zinc-700 transition hover:border-sky-500/30 hover:bg-sky-50/50 hover:text-sky-900 active:scale-[0.98] dark:border-white/[0.08] dark:bg-zinc-900 dark:text-zinc-300 dark:hover:border-sky-400/30 dark:hover:bg-sky-500/10"
                >
                  <Mic className="h-3 w-3 text-sky-500" />
                  {pergunta}
                </button>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
