import { NextResponse } from "next/server";
import { GoogleGenAI, Type } from "@google/genai";
import type {
  CotacaoItem,
  NoticiaExecutiva,
  RadarExecutivoData,
} from "@/types/radar";

export const runtime = "nodejs";
export const revalidate = 600; // Cache de 10 minutos na Vercel

interface RawRssItem {
  titulo: string;
  fonte: string;
  link: string;
  pubDate: string;
}

function decodeHtmlEntities(str: string): string {
  return str
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .trim();
}

function parseRssXml(xml: string, limit = 6): RawRssItem[] {
  const items: RawRssItem[] = [];
  const itemMatches = xml.match(/<item>[\s\S]*?<\/item>/g) || [];

  for (const block of itemMatches) {
    if (items.length >= limit) break;
    const titleRaw = block.match(/<title>([\s\S]*?)<\/title>/)?.[1] || "";
    const linkRaw = block.match(/<link>([\s\S]*?)<\/link>/)?.[1] || "";
    const pubDateRaw = block.match(/<pubDate>([\s\S]*?)<\/pubDate>/)?.[1] || "";
    const sourceRaw = block.match(/<source[^>]*>([\s\S]*?)<\/source>/)?.[1] || "";

    const fullTitle = decodeHtmlEntities(titleRaw);
    const link = decodeHtmlEntities(linkRaw);
    if (!fullTitle || !link) continue;

    // Google News coloca " - Nome da Fonte" no final do título
    let titulo = fullTitle;
    let fonte = decodeHtmlEntities(sourceRaw);
    const sepIdx = fullTitle.lastIndexOf(" - ");
    if (sepIdx > 15) {
      titulo = fullTitle.slice(0, sepIdx).trim();
      if (!fonte) fonte = fullTitle.slice(sepIdx + 3).trim();
    }

    items.push({
      titulo,
      fonte: fonte || "Mercado",
      link,
      pubDate: pubDateRaw ? decodeHtmlEntities(pubDateRaw) : "",
    });
  }

  return items;
}

async function fetchCotacoes(): Promise<CotacaoItem[]> {
  const cotacoes: CotacaoItem[] = [];

  const [awesomeRes, bcbRes] = await Promise.allSettled([
    fetch("https://economia.awesomeapi.com.br/last/USD-BRL,EUR-BRL,BTC-BRL", {
      next: { revalidate: 300 },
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
        { bid?: string; pctChange?: string }
      >;

      if (data.USDBRL?.bid) {
        const val = Number(data.USDBRL.bid);
        cotacoes.push({
          simbolo: "USD",
          nome: "Dólar",
          valor: `R$ ${val.toFixed(2).replace(".", ",")}`,
          variacaoPct: Number(data.USDBRL.pctChange ?? 0),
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
      // ignora parse error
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

  // Fallback mínimo se alguma API pública oscilar
  if (cotacoes.length === 0) {
    return [
      { simbolo: "USD", nome: "Dólar", valor: "Indisp.", variacaoPct: null },
      { simbolo: "EUR", nome: "Euro", valor: "Indisp.", variacaoPct: null },
      { simbolo: "SELIC", nome: "Selic", valor: "Indisp.", variacaoPct: null },
    ];
  }

  return cotacoes;
}

async function fetchNoticiasRSS(): Promise<RawRssItem[]> {
  const urls = [
    "https://news.google.com/rss/headlines/section/topic/BUSINESS?hl=pt-BR&gl=BR&ceid=BR:pt-419",
    "https://news.google.com/rss/headlines/section/topic/TECHNOLOGY?hl=pt-BR&gl=BR&ceid=BR:pt-419",
  ];

  const results = await Promise.allSettled(
    urls.map((url) =>
      fetch(url, {
        next: { revalidate: 600 },
        headers: {
          "User-Agent": "GestorVoz-Radar/1.0",
        },
        signal: AbortSignal.timeout(5000),
      }).then((r) => (r.ok ? r.text() : ""))
    )
  );

  const negocios =
    results[0].status === "fulfilled" ? parseRssXml(results[0].value, 5) : [];
  const tech =
    results[1].status === "fulfilled" ? parseRssXml(results[1].value, 2) : [];

  return [...negocios, ...tech].slice(0, 6);
}

function formatTempoRelativo(pubDate: string): string {
  if (!pubDate) return "Hoje";
  const dt = new Date(pubDate);
  if (Number.isNaN(dt.getTime())) return "Hoje";
  const diffMin = Math.max(
    1,
    Math.round((Date.now() - dt.getTime()) / (1000 * 60))
  );
  if (diffMin < 60) return `há ${diffMin}min`;
  const diffH = Math.round(diffMin / 60);
  if (diffH < 24) return `há ${diffH}h`;
  return `há ${Math.round(diffH / 24)}d`;
}

const RADAR_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    resumoDoDia: {
      type: Type.STRING,
      description:
        "Síntese executiva em 1 frase curta (máx 140 caracteres) sobre o clima econômico/empresarial do dia no Brasil.",
    },
    analises: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          indice: { type: Type.INTEGER },
          categoria: {
            type: Type.STRING,
            enum: ["Economia", "Negócios", "Tecnologia", "Tributos", "Mercado"],
          },
          impacto: {
            type: Type.STRING,
            description:
              "1 frase objetiva (máx 130 caracteres) explicando por que isso importa para um empresário.",
          },
        },
        required: ["indice", "categoria", "impacto"],
      },
    },
  },
  required: ["resumoDoDia", "analises"],
};

export async function GET() {
  try {
    const [cotacoes, rawNews] = await Promise.all([
      fetchCotacoes(),
      fetchNoticiasRSS(),
    ]);

    let resumoDoDia =
      "Acompanhe os principais movimentos de economia, negócios e tecnologia do dia.";
    let fonteIA: "gemini" | "fallback" = "fallback";

    let noticias: NoticiaExecutiva[] = rawNews.map((item, idx) => ({
      id: `news-${idx}`,
      titulo: item.titulo,
      fonte: item.fonte,
      link: item.link,
      publicadoEm: formatTempoRelativo(item.pubDate),
      categoria: idx >= 4 ? "Tecnologia" : "Negócios",
      impacto: "Toque para ler a matéria completa na fonte original.",
    }));

    const apiKey = process.env.GEMINI_API_KEY;
    if (apiKey && apiKey !== "sua_chave_gemini_aqui" && rawNews.length > 0) {
      try {
        const ai = new GoogleGenAI({ apiKey });
        const listaManchetes = rawNews
          .map((n, i) => `${i}. [${n.fonte}] ${n.titulo}`)
          .join("\n");

        const response = await Promise.race([
          ai.models.generateContent({
            model: "gemini-2.5-flash-lite",
            contents: [
              {
                role: "user",
                parts: [
                  {
                    text: `Manchetes do dia:\n${listaManchetes}`,
                  },
                ],
              },
            ],
            config: {
              systemInstruction:
                "Você é o editor-chefe de um briefing matinal para CEOs brasileiros (estilo Apple/Bloomberg). Sem clickbait, seja direto e cirúrgico. Classifique cada manchete e escreva 1 frase de impacto prático para empresários.",
              responseMimeType: "application/json",
              responseSchema: RADAR_SCHEMA,
              temperature: 0.2,
              maxOutputTokens: 700,
              thinkingConfig: { thinkingBudget: 0 },
            },
          }),
          new Promise<never>((_, reject) =>
            setTimeout(() => reject(new Error("Radar Gemini timeout")), 5500)
          ),
        ]);

        if (response.text) {
          const parsed = JSON.parse(response.text) as {
            resumoDoDia: string;
            analises: {
              indice: number;
              categoria: NoticiaExecutiva["categoria"];
              impacto: string;
            }[];
          };

          if (parsed.resumoDoDia) resumoDoDia = parsed.resumoDoDia;
          const mapAnalises = new Map(
            (parsed.analises || []).map((a) => [a.indice, a])
          );

          noticias = noticias.map((n, idx) => {
            const a = mapAnalises.get(idx);
            if (!a) return n;
            return {
              ...n,
              categoria: a.categoria,
              impacto: a.impacto,
            };
          });
          fonteIA = "gemini";
        }
      } catch (err) {
        console.warn("[/api/radar-executivo] Fallback sem resumo IA:", err);
      }
    }

    const payload: RadarExecutivoData = {
      atualizadoEm: new Date().toISOString(),
      resumoDoDia,
      cotacoes,
      noticias,
      fonteIA,
    };

    return NextResponse.json(payload);
  } catch (error) {
    console.error("[/api/radar-executivo] Erro:", error);
    return NextResponse.json(
      { error: "Não foi possível atualizar o Radar Executivo agora." },
      { status: 500 }
    );
  }
}
