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

export async function GET() {
  const cotacoes: CotacaoItem[] = [];
  let dolar: DolarTempoReal | null = null;

  const [awesomeRes, bcbRes] = await Promise.allSettled([
    fetch("https://economia.awesomeapi.com.br/last/USD-BRL,EUR-BRL,BTC-BRL", {
      cache: "no-store",
      signal: AbortSignal.timeout(4500),
    }),
    fetch(
      "https://api.bcb.gov.br/dados/serie/bcdata.sgs.432/dados/ultimos/1?formato=json",
      {
        next: { revalidate: 21600 },
        signal: AbortSignal.timeout(4500),
      }
    ),
  ]);

  if (awesomeRes.status === "fulfilled" && awesomeRes.value.ok) {
    try {
      const data = (await awesomeRes.value.json()) as Record<
        string,
        {
          bid?: string;
          high?: string;
          low?: string;
          pctChange?: string;
          timestamp?: string;
        }
      >;

      if (data.USDBRL?.bid) {
        const val = Number(data.USDBRL.bid);
        const high = Number(data.USDBRL.high ?? val);
        const low = Number(data.USDBRL.low ?? val);
        const pct = Number(data.USDBRL.pctChange ?? 0);
        const tsDate = data.USDBRL.timestamp
          ? new Date(Number(data.USDBRL.timestamp) * 1000)
          : new Date();

        dolar = {
          valor: val,
          valorFormatado: `R$ ${val.toFixed(2).replace(".", ",")}`,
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

      if (data.EURBRL?.bid) {
        const val = Number(data.EURBRL.bid);
        cotacoes.push({
          simbolo: "EUR",
          nome: "Euro",
          valor: `R$ ${val.toFixed(2).replace(".", ",")}`,
          variacaoPct: Number(data.EURBRL.pctChange ?? 0),
        });
      }

      if (data.BTCBRL?.bid) {
        const val = Number(data.BTCBRL.bid);
        cotacoes.push({
          simbolo: "BTC",
          nome: "Bitcoin",
          valor: `R$ ${Math.round(val / 1000)}k`,
          variacaoPct: Number(data.BTCBRL.pctChange ?? 0),
        });
      }
    } catch {
      // ignora erro de parse
    }
  }

  if (bcbRes.status === "fulfilled" && bcbRes.value.ok) {
    try {
      const arr = (await bcbRes.value.json()) as { valor?: string }[];
      if (arr?.[0]?.valor) {
        const selic = Number(arr[0].valor);
        cotacoes.push({
          simbolo: "SELIC",
          nome: "Selic",
          valor: `${selic.toFixed(2).replace(".", ",")}%`,
          variacaoPct: null,
        });
      }
    } catch {
      // ignora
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
