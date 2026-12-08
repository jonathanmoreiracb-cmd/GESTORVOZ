import { NextResponse } from "next/server";
import { GoogleGenAI, Type } from "@google/genai";
import { getTodayISO } from "@/lib/format";
import { parseVoiceFallback } from "@/lib/voice-fallback";
import type { ItemExtraidoVoz, RespostaProcessarVoz } from "@/types/finance";

export const runtime = "nodejs";

const GEMINI_MODEL = "gemini-2.5-flash";

function buildSystemPrompt(dataAtualISO: string): string {
  const [y, m, d] = dataAtualISO.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  const diaSemana = new Intl.DateTimeFormat("pt-BR", {
    weekday: "long",
  }).format(dt);

  return `Você é o motor de inteligência financeira do VoxCFO, um assistente executivo para empresários brasileiros.
Data de referência de HOJE: ${dataAtualISO} (${diaSemana}).

Sua tarefa:
1. Se receber um áudio, primeiro transcreva fielmente em Português do Brasil no campo "transcricao". Se receber texto, repita-o limpo em "transcricao".
2. Classifique se a fala do usuário é:
   - "consulta": uma pergunta sobre o caixa, saldo, gastos, contas a vencer ou lucro (ex: "Quanto gastei com fornecedores esse mês?", "O que vence amanhã?"). Nesse caso, retorne "modo": "consulta" e "itens": [].
   - "comando": um ou vários registros financeiros e/ou tarefas operacionais falados em sequência (ex: "Paguei 300 reais de internet hoje, vendi 1.500 no crédito e preciso pagar 2.000 de fornecedor sexta-feira"). Nesse caso, retorne "modo": "comando" e extraia TODOS os itens separadamente no array "itens".

Regras de extração para cada item em "itens":
- "intencao":
  * "receita": entradas já recebidas ou a receber (vendas, serviços, recebimentos).
  * "despesa": pagamentos já efetuados ou gastos avulsos.
  * "conta_pagar": compromissos futuros a pagar com data de vencimento ("preciso pagar", "tenho boleto", "vence sexta").
  * "demanda": tarefas operacionais, cobranças ou lembretes sem valor financeiro obrigatório ("cobrar nota fiscal", "ligar para contador").
- "titulo": curto, executivo e claro em PT-BR (ex: "Internet Fibra", "Venda no Crédito", "Pagamento Fornecedor").
- "valor": número em BRL (ex: 1500.50). Use 0 ou omita se for "demanda" sem valor.
- "categoria": escolha estritamente entre: "Vendas", "Serviços", "Fornecedores", "Impostos", "Folha", "Aluguel & Estrutura", "Sistemas & Assinaturas", "Marketing", "Operacional", "Financeiro", "Outros".
- "status": "pago" (se já foi pago/recebido), "pendente" (se é futuro ou a pagar/receber), "atrasado" (se pendente com data anterior a ${dataAtualISO}).
- "data_vencimento": formato YYYY-MM-DD resolvendo datas relativas ("hoje", "ontem", "amanhã", "sexta-feira", "dia 10") a partir de ${dataAtualISO}. Se não mencionada, use ${dataAtualISO}.
- "forma_pagamento": escolha entre "Pix", "Cartão de Crédito", "Cartão de Débito", "Boleto", "Dinheiro", "Transferência". Se não mencionada, infira a mais provável ("Boleto" para contas futuras, "Pix" para pagamentos/vendas rápidas).
- "natureza_custo": para "despesa" ou "conta_pagar", classifique em "fixo" (aluguel, folha, internet, sistemas) ou "variavel" (fornecedores, impostos, marketing, insumos).
- "prioridade": para "demanda", classifique em "alta", "media" ou "baixa".`;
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
            enum: ["receita", "despesa", "conta_pagar", "demanda"],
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
        },
        required: [
          "intencao",
          "titulo",
          "categoria",
          "status",
          "data_vencimento",
          "forma_pagamento",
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
    let audioBase64: string | null = null;
    let audioMimeType = "audio/webm";

    if (contentType.includes("multipart/form-data")) {
      const formData = await request.formData();
      const file = formData.get("audio");
      const dateField = formData.get("dataAtual");
      const textField = formData.get("texto");

      if (typeof dateField === "string" && /^\d{4}-\d{2}-\d{2}$/.test(dateField)) {
        dataAtual = dateField;
      }
      if (typeof textField === "string") {
        texto = textField.trim();
      }
      if (file instanceof Blob && file.size > 0) {
        const buffer = Buffer.from(await file.arrayBuffer());
        audioBase64 = buffer.toString("base64");
        audioMimeType = file.type || "audio/webm";
      }
    } else {
      const body = (await request.json()) as {
        texto?: string;
        dataAtual?: string;
      };
      texto = (body.texto || "").trim();
      if (body.dataAtual && /^\d{4}-\d{2}-\d{2}$/.test(body.dataAtual)) {
        dataAtual = body.dataAtual;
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
      return NextResponse.json(parseVoiceFallback(texto, dataAtual));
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

    const response = await ai.models.generateContent({
      model: GEMINI_MODEL,
      contents: [{ role: "user", parts }],
      config: {
        systemInstruction: buildSystemPrompt(dataAtual),
        responseMimeType: "application/json",
        responseSchema: RESPONSE_SCHEMA,
        temperature: 0.1,
      },
    });

    const rawText = response.text;
    if (!rawText) {
      throw new Error("Resposta vazia do modelo Gemini.");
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
          item.intencao === "demanda" && (!item.valor || item.valor === 0)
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
