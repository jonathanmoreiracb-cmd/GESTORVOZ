import type {
  Demanda,
  EscopoVida,
  ItemExtraidoVoz,
  NaturezaCusto,
  PrioridadeDemanda,
  RespostaConsultaCaixa,
  RespostaProcessarVoz,
  Transacao,
} from "@/types/finance";
import { addDaysISO, formatBRL, getTodayISO } from "@/lib/format";

const DIAS_SEMANA: Record<string, number> = {
  domingo: 0,
  segunda: 1,
  "segunda-feira": 1,
  terca: 2,
  terça: 2,
  "terça-feira": 2,
  "terca-feira": 2,
  quarta: 3,
  "quarta-feira": 3,
  quinta: 4,
  "quinta-feira": 4,
  sexta: 5,
  "sexta-feira": 5,
  sabado: 6,
  sábado: 6,
};

export function isConsultaFinanceira(texto: string): boolean {
  const lower = texto.trim().toLowerCase();
  if (lower.endsWith("?")) return true;
  const gatilhos = [
    "quanto ",
    "qual ",
    "quais ",
    "o que vence",
    "que vence",
    "tem alguma conta",
    "como está o caixa",
    "como esta o caixa",
    "meu saldo",
    "quanto gastei",
    "quanto vendi",
    "quanto faturei",
    "quanto tenho",
    "resumo ",
    "lucro ",
  ];
  return gatilhos.some((g) => lower.includes(g));
}

function resolveRelativeDate(segment: string, baseISO: string): string {
  const lower = segment.toLowerCase();
  if (lower.includes("ontem")) return addDaysISO(baseISO, -1);
  if (lower.includes("amanhã") || lower.includes("amanha")) {
    return addDaysISO(baseISO, 1);
  }
  if (lower.includes("depois de amanhã") || lower.includes("depois de amanha")) {
    return addDaysISO(baseISO, 2);
  }
  if (lower.includes("hoje")) return baseISO;

  // Dia da semana (ex: "sexta-feira", "na quinta")
  for (const [nome, targetDay] of Object.entries(DIAS_SEMANA)) {
    if (lower.includes(nome)) {
      const [y, m, d] = baseISO.split("-").map(Number);
      const baseDate = new Date(y, m - 1, d);
      const currentDay = baseDate.getDay();
      let delta = (targetDay - currentDay + 7) % 7;
      if (delta === 0) delta = 7;
      return addDaysISO(baseISO, delta);
    }
  }

  // "dia 10", "no dia 15"
  const diaMatch = lower.match(/\bdia\s+(\d{1,2})\b/);
  if (diaMatch) {
    const dayNum = Math.min(31, Math.max(1, Number(diaMatch[1])));
    const [y, m, d] = baseISO.split("-").map(Number);
    const targetDate = new Date(y, m - 1, dayNum);
    if (dayNum < d) {
      targetDate.setMonth(targetDate.getMonth() + 1);
    }
    const ny = targetDate.getFullYear();
    const nm = String(targetDate.getMonth() + 1).padStart(2, "0");
    const nd = String(targetDate.getDate()).padStart(2, "0");
    return `${ny}-${nm}-${nd}`;
  }

  return baseISO;
}

const EXTENSO_VALORES: Record<string, number> = {
  cem: 100,
  duzentos: 200,
  trezentos: 300,
  quatrocentos: 400,
  quinhentos: 500,
  seiscentos: 600,
  setecentos: 700,
  oitocentos: 800,
  novecentos: 900,
  mil: 1000,
};

function extractValorBRL(segment: string): number | null {
  const lower = segment.toLowerCase();

  // "2 mil", "1,5 mil", "3.5 mil"
  const milMatch = lower.match(/(\d+(?:[.,]\d+)?)\s*mil\b/);
  if (milMatch) {
    const n = parseFloat(milMatch[1].replace(",", "."));
    if (!Number.isNaN(n)) return Math.round(n * 1000 * 100) / 100;
  }

  // "R$ 1.500,00" ou "1.500" ou "300 reais" ou "250,50"
  const cleaned = lower.replace(/\bdia\s+\d{1,2}\b/g, "");
  const numMatch = cleaned.match(
    /(?:r\$\s*)?(\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?|\d+(?:,\d{1,2})?)/
  );
  if (numMatch) {
    const raw = numMatch[1].replace(/\./g, "").replace(",", ".");
    const val = parseFloat(raw);
    if (!Number.isNaN(val) && val > 0) return val;
  }

  // Fallback para valores falados por extenso (ex: "trezentos reais", "mil e quinhentos")
  let somaExtenso = 0;
  for (const [palavra, valor] of Object.entries(EXTENSO_VALORES)) {
    if (new RegExp(`\\b${palavra}\\b`).test(lower)) {
      somaExtenso += valor;
    }
  }
  if (somaExtenso > 0) return somaExtenso;

  return null;
}

function detectFormaPagamento(segment: string): string {
  const lower = segment.toLowerCase();
  if (lower.includes("pix")) return "Pix";
  if (lower.includes("crédito") || lower.includes("credito")) {
    return "Cartão de Crédito";
  }
  if (lower.includes("débito") || lower.includes("debito")) {
    return "Cartão de Débito";
  }
  if (lower.includes("cartão") || lower.includes("cartao")) {
    return "Cartão de Crédito";
  }
  if (lower.includes("boleto")) return "Boleto";
  if (lower.includes("dinheiro") || lower.includes("espécie")) return "Dinheiro";
  if (lower.includes("transferência") || lower.includes("ted")) {
    return "Transferência";
  }
  return "Pix";
}

function detectCategoria(segment: string, intencao: string): {
  categoria: string;
  natureza_custo: NaturezaCusto;
} {
  const lower = segment.toLowerCase();
  if (intencao === "receita") {
    if (lower.includes("serviço") || lower.includes("consultoria")) {
      return { categoria: "Serviços", natureza_custo: "variavel" };
    }
    return { categoria: "Vendas", natureza_custo: "variavel" };
  }
  if (lower.includes("fornecedor") || lower.includes("estoque") || lower.includes("mercadoria")) {
    return { categoria: "Fornecedores", natureza_custo: "variavel" };
  }
  if (lower.includes("aluguel") || lower.includes("condomínio") || lower.includes("luz") || lower.includes("energia")) {
    return { categoria: "Aluguel & Estrutura", natureza_custo: "fixo" };
  }
  if (lower.includes("internet") || lower.includes("sistema") || lower.includes("software") || lower.includes("assinatura")) {
    return { categoria: "Sistemas & Assinaturas", natureza_custo: "fixo" };
  }
  if (lower.includes("folha") || lower.includes("salário") || lower.includes("funcionário") || lower.includes("pró-labore")) {
    return { categoria: "Folha", natureza_custo: "fixo" };
  }
  if (lower.includes("imposto") || lower.includes("das") || lower.includes("darf") || lower.includes("taxa")) {
    return { categoria: "Impostos", natureza_custo: "variavel" };
  }
  if (lower.includes("ads") || lower.includes("marketing") || lower.includes("tráfego") || lower.includes("anúncio")) {
    return { categoria: "Marketing", natureza_custo: "variavel" };
  }
  return { categoria: "Operacional", natureza_custo: "variavel" };
}

function capitalize(str: string): string {
  const s = str.trim();
  if (!s) return "Lançamento por voz";
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function detectEscopo(
  segment: string,
  escopoPadrao: EscopoVida
): EscopoVida {
  const lower = segment.toLowerCase();
  const pessoais = [
    "pessoal",
    "mercado",
    "supermercado",
    "restaurante",
    "jantar",
    "almoço",
    "academia",
    "médico",
    "medico",
    "farmácia",
    "farmacia",
    "escola",
    "família",
    "familia",
    "viagem",
    "lazer",
    "casa",
  ];
  const empresariais = [
    "empresa",
    "fornecedor",
    "cliente",
    "nota fiscal",
    "imposto",
    "das",
    "folha",
    "funcionário",
    "marketing",
    "ads",
    "venda",
    "vendi",
  ];

  if (pessoais.some((k) => lower.includes(k))) return "pessoal";
  if (empresariais.some((k) => lower.includes(k))) return "empresa";
  return escopoPadrao;
}

/**
 * Parser local inteligente em PT-BR usado apenas como fallback
 * quando GEMINI_API_KEY não está configurada.
 */
export function parseVoiceFallback(
  texto: string,
  baseISO: string = getTodayISO(),
  escopoPadrao: EscopoVida = "empresa"
): RespostaProcessarVoz {
  const clean = texto.trim();
  if (isConsultaFinanceira(clean)) {
    return {
      transcricao: clean,
      modo: "consulta",
      itens: [],
      fonte: "fallback-local",
    };
  }

  // Divide frases compostas por vírgula, ponto e vírgula ou " e " antes de verbos financeiros
  const segments = clean
    .split(
      /(?:,|;|\.\s+|\s+e\s+(?=(?:paguei|vendi|recebi|faturei|gastei|comprei|preciso|tenho que|lembrar|cobrar|pagar|enviar|ligar|agendar)))/i
    )
    .map((s) => s.trim())
    .filter((s) => s.length > 2);

  const itens: ItemExtraidoVoz[] = segments.map((seg, idx) => {
    const lower = seg.toLowerCase();
    const valor = extractValorBRL(seg);
    const dataVenc = resolveRelativeDate(seg, baseISO);
    const forma = detectFormaPagamento(seg);

    const isFuturePay =
      lower.includes("preciso pagar") ||
      lower.includes("tenho que pagar") ||
      lower.includes("vou pagar") ||
      lower.includes("a pagar") ||
      lower.includes("vence") ||
      (lower.includes("pagar") && !lower.includes("paguei"));

    const isReceita =
      lower.includes("vendi") ||
      lower.includes("recebi") ||
      lower.includes("faturei") ||
      lower.includes("entrou") ||
      lower.includes("venda");

    const isNota =
      valor === null &&
      (lower.includes("anotar") ||
        lower.includes("anota ") ||
        lower.includes("ideia") ||
        lower.includes("nota de reunião") ||
        lower.includes("insight"));

    const isDemanda =
      valor === null ||
      lower.includes("cobrar") ||
      lower.includes("lembrar") ||
      lower.includes("enviar") ||
      lower.includes("ligar") ||
      lower.includes("agendar") ||
      lower.includes("falar com");

    let intencao: ItemExtraidoVoz["intencao"] = "despesa";
    let status: ItemExtraidoVoz["status"] = "pago";
    let prioridade: PrioridadeDemanda = "media";

    if (isNota) {
      intencao = "nota";
      status = "pendente";
    } else if (isDemanda && valor === null) {
      intencao = "demanda";
      status = "pendente";
      if (lower.includes("urgente") || lower.includes("hoje") || lower.includes("cobrar")) {
        prioridade = "alta";
      }
    } else if (isFuturePay) {
      intencao = "conta_pagar";
      status = dataVenc < baseISO ? "atrasado" : "pendente";
    } else if (isReceita) {
      intencao = "receita";
      status = lower.includes("receber") || dataVenc > baseISO ? "pendente" : "pago";
    } else {
      intencao = "despesa";
      status = dataVenc > baseISO ? "pendente" : "pago";
    }

    const { categoria, natureza_custo } = detectCategoria(seg, intencao);

    // Gera um título mais limpo
    const tituloLimpo = seg
      .replace(/^(eu\s+)?(paguei|gastei|vendi|recebi|faturei|preciso pagar|tenho que pagar)\s+/i, "")
      .replace(/(?:r\$\s*)?\d{1,3}(?:\.\d{3})*(?:,\d{1,2})?\s*(?:reais|mil)?\s*(?:de\s+)?/gi, "")
      .replace(/\b(hoje|amanhã|amanha|ontem|no pix|no crédito|no credito|no débito|no debito|no boleto|na sexta-feira|sexta-feira|quinta-feira|quarta-feira|terça-feira|segunda-feira)\b/gi, "")
      .replace(/\s+/g, " ")
      .trim();

    const tituloFinal =
      tituloLimpo.length >= 3
        ? capitalize(tituloLimpo)
        : intencao === "receita"
          ? `Receita — ${categoria}`
          : intencao === "demanda"
            ? capitalize(seg)
            : `${categoria} — Lançamento`;

    return {
      tempId: `voice-${Date.now()}-${idx}`,
      intencao,
      titulo: tituloFinal,
      valor,
      categoria: intencao === "demanda" ? "Operacional" : categoria,
      status,
      data_vencimento: dataVenc,
      forma_pagamento: forma,
      natureza_custo: intencao === "despesa" || intencao === "conta_pagar" ? natureza_custo : undefined,
      prioridade: intencao === "demanda" ? prioridade : undefined,
      escopo: detectEscopo(seg, escopoPadrao),
    };
  });

  return {
    transcricao: clean,
    modo: "comando",
    itens,
    fonte: "fallback-local",
    aviso:
      "Modo local ativo (configure GEMINI_API_KEY para extração neural com Gemini 2.5 Flash).",
  };
}

/**
 * Motor analítico local para "Pergunte ao Caixa" quando GEMINI_API_KEY não está definida.
 */
export function answerCaixaFallback(
  pergunta: string,
  saldoInicial: number,
  transacoes: Transacao[],
  demandas: Demanda[]
): RespostaConsultaCaixa {
  const lower = pergunta.toLowerCase();
  const hoje = getTodayISO();
  const amanha = addDaysISO(hoje, 1);
  const mesAtual = hoje.slice(0, 7);

  // 1. O que vence amanhã / hoje?
  if (lower.includes("amanhã") || lower.includes("amanha")) {
    const contas = transacoes.filter(
      (t) => t.tipo === "despesa" && t.status === "pendente" && t.data_referencia === amanha
    );
    const total = contas.reduce((acc, t) => acc + Number(t.valor), 0);
    return {
      pergunta,
      resposta_curta:
        contas.length === 0
          ? "Nenhuma conta vence amanhã. Seu caixa está tranquilo para amanhã."
          : `Você tem ${contas.length} conta(s) vencendo amanhã, totalizando ${formatBRL(total)}.`,
      valor_destaque: total,
      detalhes: contas.map((c) => ({
        label: c.titulo,
        valor: formatBRL(c.valor),
      })),
      fonte: "fallback-local",
    };
  }

  if (lower.includes("hoje") && lower.includes("vence")) {
    const contas = transacoes.filter(
      (t) => t.tipo === "despesa" && t.status === "pendente" && t.data_referencia <= hoje
    );
    const total = contas.reduce((acc, t) => acc + Number(t.valor), 0);
    return {
      pergunta,
      resposta_curta:
        contas.length === 0
          ? "Não há contas vencendo hoje nem atrasadas."
          : `Existem ${contas.length} conta(s) vencendo hoje ou atrasadas, somando ${formatBRL(total)}.`,
      valor_destaque: total,
      detalhes: contas.map((c) => ({
        label: `${c.titulo} (${c.data_referencia < hoje ? "Atrasada" : "Hoje"})`,
        valor: formatBRL(c.valor),
      })),
      fonte: "fallback-local",
    };
  }

  // 2. Gastos por categoria (ex: fornecedores, marketing, impostos, folha)
  const categoriasConhecidas = [
    "fornecedores",
    "marketing",
    "impostos",
    "folha",
    "aluguel",
    "operacional",
    "sistemas",
  ];
  const catEncontrada = categoriasConhecidas.find((c) => lower.includes(c));
  if (catEncontrada) {
    const filtradas = transacoes.filter(
      (t) =>
        t.tipo === "despesa" &&
        t.data_referencia.startsWith(mesAtual) &&
        (t.categoria.toLowerCase().includes(catEncontrada) ||
          t.titulo.toLowerCase().includes(catEncontrada))
    );
    const total = filtradas.reduce((acc, t) => acc + Number(t.valor), 0);
    return {
      pergunta,
      resposta_curta: `Neste mês, seus gastos com ${catEncontrada} somam ${formatBRL(total)} em ${filtradas.length} lançamento(s).`,
      valor_destaque: total,
      detalhes: filtradas.slice(0, 5).map((t) => ({
        label: `${t.titulo} (${t.status === "pago" ? "Pago" : "Pendente"})`,
        valor: formatBRL(t.valor),
      })),
      fonte: "fallback-local",
    };
  }

  // 3. Resumo geral de caixa / saldo / lucro
  const receitasPagas = transacoes
    .filter((t) => t.tipo === "receita" && t.status === "pago")
    .reduce((acc, t) => acc + Number(t.valor), 0);
  const despesasPagas = transacoes
    .filter((t) => t.tipo === "despesa" && t.status === "pago")
    .reduce((acc, t) => acc + Number(t.valor), 0);
  const saldoAtual = saldoInicial + receitasPagas - despesasPagas;

  const aPagar7d = transacoes
    .filter(
      (t) =>
        t.tipo === "despesa" &&
        t.status === "pendente" &&
        t.data_referencia <= addDaysISO(hoje, 7)
    )
    .reduce((acc, t) => acc + Number(t.valor), 0);

  const pendentes = demandas.filter((d) => !d.concluida).length;

  return {
    pergunta,
    resposta_curta: `Seu saldo atual em caixa é ${formatBRL(saldoAtual)}. Nos próximos 7 dias há ${formatBRL(aPagar7d)} em contas a pagar e ${pendentes} pendência(s) aberta(s).`,
    valor_destaque: saldoAtual,
    detalhes: [
      { label: "Receitas recebidas", valor: formatBRL(receitasPagas) },
      { label: "Despesas pagas", valor: formatBRL(despesasPagas) },
      { label: "A pagar (7 dias)", valor: formatBRL(aPagar7d) },
      { label: "Demandas abertas", valor: `${pendentes}` },
    ],
    fonte: "fallback-local",
  };
}
