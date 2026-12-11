import { NextResponse } from "next/server";
import { GoogleGenAI, Type } from "@google/genai";
import { getTodayISO } from "@/lib/format";
import { parseVoiceFallback } from "@/lib/voice-fallback";
import type { ItemExtraidoVoz, RespostaProcessarVoz } from "@/types/finance";

export const runtime = "nodejs";

const GEMINI_MODELS = ["gemini-2.5-flash-lite", "gemini-2.5-flash"] as const;

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("Gemini timeout")), ms);
    promise.then(
      (v) => {
        clearTimeout(timer);
        resolve(v);
      },
      (e) => {
        clearTimeout(timer);
        reject(e);
      }
    );
  });
}

function buildSystemPrompt(
  dataAtualISO: string,
  escopoPadrao: "empresa" | "pessoal"
): string {
  const [y, m, d] = dataAtualISO.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  const diaSemana = new Intl.DateTimeFormat("pt-BR", {
    weekday: "long",
  }).format(dt);

  return `Motor financeiro do GestorVoz (PT-BR). Hoje: ${dataAtualISO} (${diaSemana}). Contexto ativo na tela: "${escopoPadrao}".
Se receber áudio, transcreva fielmente em PT-BR no campo "transcricao" (corrigindo ruídos de ditado como "pics"->"Pix", valores falados por extenso para números exatos).
Se for pergunta sobre caixa/gastos/vencimentos -> modo="consulta", itens=[].
Se for comando -> modo="comando", extraia todos os itens em "itens":
- intencao: "receita" | "despesa" | "conta_pagar" (futuro) | "demanda" (tarefa/cobrança com ação) | "nota" (ideia, anotação de reunião, insight ou decisão sem valor financeiro)
- escopo: "empresa" | "pessoal" (se mencionar mercado, academia, escola, jantar, médico, família, pessoal -> "pessoal"; se mencionar fornecedor, cliente, imposto, folha, venda, empresa -> "empresa"; caso contrário use "${escopoPadrao}")
- titulo: curto, limpo e executivo (sem repetir o valor nem a data)
- valor: numero BRL preciso (null se demanda sem valor)
- categoria: "Vendas"|"Serviços"|"Fornecedores"|"Impostos"|"Folha"|"Aluguel & Estrutura"|"Sistemas & Assinaturas"|"Marketing"|"Operacional"|"Financeiro"|"Moradia"|"Alimentação"|"Saúde"|"Lazer"|"Educação"|"Investimentos"|"Outros"
- status: "pago"|"pendente"|"atrasado"
- data_vencimento: YYYY-MM-DD resolvendo hoje/ontem/amanhã/dia da semana/dia N
- forma_pagamento: "Pix"|"Cartão de Crédito"|"Cartão de Débito"|"Boleto"|"Dinheiro"|"Transferência"
- natureza_custo: "fixo"|"variavel" (para despesa/conta_pagar)
- prioridade: "alta"|"media"|"baixa" (para demanda)`;
}

const RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    transcricao: {
      type: Type.STRING,
      description: "Transcrição fiel em português do comando ou pergunta do usuário.",
    },
    modo: {
      type: Type.STRING,
      enum: ["comando", "consulta"],
      description: "Indica se o usuário fez uma pergunta ao caixa ou ditou lançamentos/demandas.",
    },
    itens: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          intencao: {
            type: Type.STRING,
            enum: ["receita", "despesa", "conta_pagar", "demanda", "nota"],
          },
          titulo: { type: Type.STRING },
          valor: { type: Type.NUMBER, nullable: true },
          categoria: { type: Type.STRING },
          status: {
            type: Type.STRING,
            enum: ["pago", "pendente", "atrasado"],
          },
          data_vencimento: {
            type: Type.STRING,
            description: "Data resolvida no formato YYYY-MM-DD",
          },
          forma_pagamento: { type: Type.STRING },
          natureza_custo: {
            type: Type.STRING,
            enum: ["fixo", "variavel"],
            nullable: true,
          },
          prioridade: {
            type: Type.STRING,
            enum: ["alta", "media", "baixa"],
            nullable: true,
          },
          escopo: {
            type: Type.STRING,
            enum: ["empresa", "pessoal"],
          },
        },
        required: [
          "intencao",
          "titulo",
          "categoria",
          "status",
          "data_vencimento",
          "forma_pagamento",
          "escopo",
        ],
      },
    },
  },
  required: ["transcricao", "modo", "itens"],
};

export async function POST(request: Request) {
  try {
    const contentType = request.headers.get("content-type") || "";
    let texto = "";
    let dataAtual = getTodayISO();
    let escopoAtual: "empresa" | "pessoal" = "empresa";
    let audioBase64: string | null = null;
    let audioMimeType = "audio/webm";

    if (contentType.includes("multipart/form-data")) {
      const formData = await request.formData();
      const file = formData.get("audio");
      const dateField = formData.get("dataAtual");
      const textField = formData.get("texto");
      const escopoField = formData.get("escopoAtual");

      if (typeof dateField === "string" && /^\d{4}-\d{2}-\d{2}$/.test(dateField)) {
        dataAtual = dateField;
      }
      if (escopoField === "pessoal" || escopoField === "empresa") {
        escopoAtual = escopoField;
      }
      if (typeof textField === "string") {
        texto = textField.trim();
      }
      if (file instanceof Blob && file.size > 0) {
        const buffer = Buffer.from(await file.arrayBuffer());
        audioBase64 = buffer.toString("base64");
        audioMimeType = (file.type || "audio/webm").split(";")[0].trim();
      }
    } else {
      const body = (await request.json()) as {
        texto?: string;
        dataAtual?: string;
        escopoAtual?: "empresa" | "pessoal";
      };
      texto = (body.texto || "").trim();
      if (body.dataAtual && /^\d{4}-\d{2}-\d{2}$/.test(body.dataAtual)) {
        dataAtual = body.dataAtual;
      }
      if (body.escopoAtual === "pessoal" || body.escopoAtual === "empresa") {
        escopoAtual = body.escopoAtual;
      }
    }

    if (!texto && !audioBase64) {
      return NextResponse.json(
        { error: "Envie um texto transcrito ou um arquivo de áudio." },
        { status: 400 }
      );
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey || apiKey === "sua_chave_gemini_aqui") {
      if (!texto) {
        return NextResponse.json(
          {
            error:
              "Para transcrever áudio gravado diretamente, configure GEMINI_API_KEY no arquivo .env.local (ou use a transcrição ao vivo do navegador).",
          },
          { status: 400 }
        );
      }
      return NextResponse.json(parseVoiceFallback(texto, dataAtual, escopoAtual));
    }

    const ai = new GoogleGenAI({ apiKey });

    const parts: Array<
      | { text: string }
      | { inlineData: { mimeType: string; data: string } }
    > = [];

    if (audioBase64) {
      parts.push({
        inlineData: {
          mimeType: audioMimeType,
          data: audioBase64,
        },
      });
      parts.push({
        text: "Transcreva este áudio em Português do Brasil e extraia todas as intenções financeiras e demandas conforme as regras.",
      });
    } else {
      parts.push({
        text: `Comando de voz do empresário: "${texto}"`,
      });
    }

    let rawText: string | undefined;
    let lastError: unknown = null;

    for (const model of GEMINI_MODELS) {
      try {
        const response = await withTimeout(
          ai.models.generateContent({
            model,
            contents: [{ role: "user", parts }],
            config: {
              systemInstruction: buildSystemPrompt(dataAtual, escopoAtual),
              responseMimeType: "application/json",
              responseSchema: RESPONSE_SCHEMA,
              temperature: 0.1,
              maxOutputTokens: 768,
              thinkingConfig: { thinkingBudget: 0 },
            },
          }),
          audioBase64 ? 12000 : 6500
        );
        if (response.text) {
          rawText = response.text;
          break;
        }
      } catch (err) {
        lastError = err;
        console.warn(`[/api/processar-voz] Falha no modelo ${model}:`, err);
      }
    }

    if (!rawText) {
      if (texto) {
        console.warn(
          "[/api/processar-voz] Usando fallback local devido a instabilidade da API Gemini:",
          lastError
        );
        return NextResponse.json(parseVoiceFallback(texto, dataAtual, escopoAtual));
      }
      throw lastError ?? new Error("Resposta vazia do modelo Gemini.");
    }

    const parsed = JSON.parse(rawText) as {
      transcricao: string;
      modo: "comando" | "consulta";
      itens: Omit<ItemExtraidoVoz, "tempId">[];
    };

    const payload: RespostaProcessarVoz = {
      transcricao: parsed.transcricao || texto,
      modo: parsed.modo === "consulta" ? "consulta" : "comando",
      itens: (parsed.itens || []).map((item, idx) => ({
        ...item,
        tempId: `gemini-${Date.now()}-${idx}`,
        valor:
          (item.intencao === "demanda" || item.intencao === "nota") &&
          (!item.valor || item.valor === 0)
            ? null
            : typeof item.valor === "number"
              ? item.valor
              : null,
      })),
      fonte: "gemini",
    };

    return NextResponse.json(payload);
  } catch (error) {
    console.error("[/api/processar-voz] Erro:", error);
    return NextResponse.json(
      {
        error:
          "Não foi possível processar o comando de voz agora. Tente novamente.",
      },
      { status: 500 }
    );
  }
}
