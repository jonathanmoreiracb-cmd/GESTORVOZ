import { NextResponse } from "next/server";
import type {
  CotacaoItem,
  CotacoesTempoRealResponse,
  DolarTempoReal,
} from "@/types/radar";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function formatHoraBR(date: Date): string {
  return new Intl.DateTimeFormat("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    timeZone: "America/Sao_Paulo",
  }).format(date);
}

interface YahooChartMeta {
  regularMarketPrice?: number;
  regularMarketDayHigh?: number;
  regularMarketDayLow?: number;
  regularMarketChangePercent?: number;
  chartPreviousClose?: number;
  regularMarketTime?: number;
}

async function fetchYahooQuote(symbol: string): Promise<YahooChartMeta | null> {
  try {
    const res = await fetch(
      `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?interval=5m&range=1d`,
      {
        cache: "no-store",
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        },
        signal: AbortSignal.timeout(4500),
      }
    );
    if (!res.ok) return null;
    const json = (await res.json()) as {
      chart?: { result?: { meta?: YahooChartMeta }[] };
    };
    return json.chart?.result?.[0]?.meta ?? null;
  } catch {
    return null;
  }
}

async function fetchOpenErFallback(): Promise<{
  usdBrl?: number;
  eurBrl?: number;
} | null> {
  try {
    const res = await fetch("https://open.er-api.com/v6/latest/USD", {
      cache: "no-store",
      signal: AbortSignal.timeout(4500),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      rates?: { BRL?: number; EUR?: number };
    };
    const usdBrl = data.rates?.BRL;
    const usdEur = data.rates?.EUR;
    const eurBrl = usdBrl && usdEur ? usdBrl / usdEur : undefined;
    return { usdBrl, eurBrl };
  } catch {
    return null;
  }
}

export async function GET() {
  const cotacoes: CotacaoItem[] = [];
  let dolar: DolarTempoReal | null = null;

  const [usdMeta, eurMeta, btcRes, bcbRes] = await Promise.all([
    fetchYahooQuote("BRL=X"),
    fetchYahooQuote("EURBRL=X"),
    fetch("https://api.coinbase.com/v2/prices/BTC-BRL/spot", {
      cache: "no-store",
      signal: AbortSignal.timeout(4000),
    })
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null) as Promise<{ data?: { amount?: string } } | null>,
    fetch(
      "https://api.bcb.gov.br/dados/serie/bcdata.sgs.432/dados/ultimos/1?formato=json",
      {
        next: { revalidate: 21600 },
        signal: AbortSignal.timeout(4000),
      }
    )
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null) as Promise<{ valor?: string }[] | null>,
  ]);

  let usdPrice = usdMeta?.regularMarketPrice;
  let eurPrice = eurMeta?.regularMarketPrice;
  let usdPct = usdMeta?.regularMarketChangePercent;
  let usdHigh = usdMeta?.regularMarketDayHigh;
  let usdLow = usdMeta?.regularMarketDayLow;

  // Fallback em tempo real via Binance USDTBRL se o Yahoo bloquear o IP do servidor
  if (!usdPrice) {
    try {
      const binanceRes = await fetch(
        "https://api.binance.com/api/v3/ticker/24hr?symbol=USDTBRL",
        { cache: "no-store", signal: AbortSignal.timeout(3500) }
      );
      if (binanceRes.ok) {
        const b = (await binanceRes.json()) as {
          lastPrice?: string;
          highPrice?: string;
          lowPrice?: string;
          priceChangePercent?: string;
        };
        if (b.lastPrice) {
          usdPrice = Number(b.lastPrice);
          usdHigh = Number(b.highPrice ?? usdPrice);
          usdLow = Number(b.lowPrice ?? usdPrice);
          usdPct = Number(b.priceChangePercent ?? 0);
        }
      }
    } catch {
      // segue para Open ER-API
    }
  }

  // Último fallback via Open ER-API
  if (!usdPrice || !eurPrice) {
    const fb = await fetchOpenErFallback();
    if (!usdPrice && fb?.usdBrl) usdPrice = fb.usdBrl;
    if (!eurPrice && fb?.eurBrl) eurPrice = fb.eurBrl;
  }

  if (usdPrice) {
    const prev = usdMeta?.chartPreviousClose;
    const pct =
      typeof usdPct === "number"
        ? usdPct
        : prev
          ? ((usdPrice - prev) / prev) * 100
          : 0;
    const high = usdHigh ?? usdPrice;
    const low = usdLow ?? usdPrice;
    const tsDate = usdMeta?.regularMarketTime
      ? new Date(usdMeta.regularMarketTime * 1000)
      : new Date();

    dolar = {
      valor: usdPrice,
      valorFormatado: `R$ ${usdPrice.toFixed(2).replace(".", ",")}`,
      variacaoPct: pct,
      maxima: `R$ ${high.toFixed(2).replace(".", ",")}`,
      minima: `R$ ${low.toFixed(2).replace(".", ",")}`,
      atualizadoHora: formatHoraBR(tsDate),
    };

    cotacoes.push({
      simbolo: "USD",
      nome: "Dólar",
      valor: dolar.valorFormatado,
      variacaoPct: pct,
    });
  }

  if (eurPrice) {
    const prev = eurMeta?.chartPreviousClose;
    const pct =
      typeof eurMeta?.regularMarketChangePercent === "number"
        ? eurMeta.regularMarketChangePercent
        : prev
          ? ((eurPrice - prev) / prev) * 100
          : null;
    cotacoes.push({
      simbolo: "EUR",
      nome: "Euro",
      valor: `R$ ${eurPrice.toFixed(2).replace(".", ",")}`,
      variacaoPct: pct,
    });
  }

  if (btcRes?.data?.amount) {
    const btcVal = Number(btcRes.data.amount);
    if (!Number.isNaN(btcVal) && btcVal > 0) {
      cotacoes.push({
        simbolo: "BTC",
        nome: "Bitcoin",
        valor: `R$ ${Math.round(btcVal / 1000)}k`,
        variacaoPct: null,
      });
    }
  }

  if (bcbRes?.[0]?.valor) {
    const selic = Number(bcbRes[0].valor);
    if (!Number.isNaN(selic)) {
      cotacoes.push({
        simbolo: "SELIC",
        nome: "Selic",
        valor: `${selic.toFixed(2).replace(".", ",")}%`,
        variacaoPct: null,
      });
    }
  }

  const payload: CotacoesTempoRealResponse = {
    dolar,
    cotacoes,
    atualizadoEm: new Date().toISOString(),
  };

  return NextResponse.json(payload, {
    headers: {
      "Cache-Control": "no-store, max-age=0",
    },
  });
}
