import { NextResponse } from "next/server";
import { GoogleGenAI, Type } from "@google/genai";
import { getTodayISO } from "@/lib/format";
import type { ItemChecklistCompra } from "@/types/finance";

export const runtime = "nodejs";

// Para recibos escritos à mão, gemini-2.5-flash tem visão significativamente superior;
// se oscilar ou der timeout, cai para gemini-2.5-flash-lite.
const GEMINI_MODELS = ["gemini-2.5-flash", "gemini-2.5-flash-lite"] as const;

const COMPROVANTE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    fornecedor: {
      type: Type.STRING,
      description:
        "Nome da distribuidora, loja ou fornecedor identificado na nota/recibo.",
    },
    valor_total: {
      type: Type.NUMBER,
      description: "Valor total do pedido/recibo em BRL.",
    },
    data_compra: {
      type: Type.STRING,
      description: "Data da compra no formato YYYY-MM-DD.",
    },
    itens: {
      type: Type.ARRAY,
      description:
        "Lista item a item de todos os produtos, peças ou materiais presentes na nota para conferência por check.",
      items: {
        type: Type.OBJECT,
        properties: {
          quantidade: {
            type: Type.STRING,
            description: "Quantidade (ex: '5', '2x', '10m').",
          },
          descricao: {
            type: Type.STRING,
            description:
              "Nome claro e legível da peça ou material em português (expandindo abreviações manuscritas com base no contexto fornecido).",
          },
          valor_unitario: {
            type: Type.NUMBER,
            nullable: true,
            description: "Valor unitário do item em BRL (ex: 350.00).",
          },
          valor_total: {
            type: Type.NUMBER,
            nullable: true,
            description:
              "Valor total desta linha (quantidade x valor_unitario) em BRL.",
          },
        },
        required: ["descricao"],
      },
    },
  },
  required: ["fornecedor", "valor_total", "data_compra", "itens"],
};

export interface RespostaLerComprovanteCompra {
  fornecedor: string;
  valor_total: number;
  data_compra: string;
  itens_checklist: ItemChecklistCompra[];
  resumo_texto: string;
}

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const file = formData.get("documento");
    const contextoField = formData.get("contexto");
    const negocioField = formData.get("negocioNome");
    const dateField = formData.get("dataAtual");

    const contexto =
      typeof contextoField === "string" ? contextoField.trim() : "";
    const negocioNome =
      typeof negocioField === "string" ? negocioField.trim() : "";
    const dataAtual =
      typeof dateField === "string" && /^\d{4}-\d{2}-\d{2}$/.test(dateField)
        ? dateField
        : getTodayISO();

    if (!(file instanceof Blob) || file.size === 0) {
      return NextResponse.json(
        { error: "Envie a foto do recibo, pedido ou comprovante." },
        { status: 400 }
      );
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey || apiKey === "sua_chave_gemini_aqui") {
      return NextResponse.json(
        { error: "Configure GEMINI_API_KEY para leitura inteligente de notas." },
        { status: 400 }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const base64 = buffer.toString("base64");
    const mimeType = (file.type || "image/jpeg").split(";")[0].trim();

    const ai = new GoogleGenAI({ apiKey });
    let rawText: string | undefined;

    const systemPrompt = `Você é um especialista em leitura de notas fiscais, pedidos de fornecedores e recibos ESCRITOS À MÃO em Português do Brasil.
Hoje: ${dataAtual}.
${negocioNome ? `Negócio/Unidade do cliente: "${negocioNome}".` : ""}
${contexto ? `DICA DO CLIENTE SOBRE O QUE SE TRATA ESTA NOTA: "${contexto}". Use essa dica fortemente para decifrar caligrafia difícil, siglas e abreviações (ex: "tl 14p" -> "Tela iPhone 14 Pro", "bat 13" -> "Bateria iPhone 13", "con" -> "Conector de carga", "pel" -> "Película").` : ""}

Regras:
1. Extraia CADA item da nota separadamente no array "itens" para que o empresário possa dar check (✓) um por um quando a caixa chegar.
2. Expanda abreviações manuscritas para nomes claros e fáceis de conferir.
3. Para CADA item, extraia "quantidade", "valor_unitario" (em BRL) e "valor_total" da linha (em BRL). Se a nota só mostrar quantidade e total da linha, calcule valor_unitario = valor_total / quantidade. Se só mostrar quantidade e unitário, calcule valor_total = quantidade * valor_unitario.
4. Se algum item estiver parcialmente ilegível, use o contexto do cliente para inferir a leitura mais provável e sinalize brevemente entre parênteses "(conferir)" se houver dúvida.
5. Extraia o "fornecedor", o "valor_total" geral da nota em número (BRL) e a "data_compra" (YYYY-MM-DD, use ${dataAtual} se não houver data visível).`;

    for (const model of GEMINI_MODELS) {
      try {
        const response = await Promise.race([
          ai.models.generateContent({
            model,
            contents: [
              {
                role: "user",
                parts: [
                  {
                    inlineData: {
                      mimeType,
                      data: base64,
                    },
                  },
                  {
                    text: "Leia este recibo/comprovante e gere a lista completa de itens para conferência na chegada.",
                  },
                ],
              },
            ],
            config: {
              systemInstruction: systemPrompt,
              responseMimeType: "application/json",
              responseSchema: COMPROVANTE_SCHEMA,
              temperature: 0.1,
              maxOutputTokens: 1024,
              thinkingConfig: { thinkingBudget: 0 },
            },
          }),
          new Promise<never>((_, reject) =>
            setTimeout(() => reject(new Error("Vision timeout")), 14000)
          ),
        ]);

        if (response.text) {
          rawText = response.text;
          break;
        }
      } catch (err) {
        console.warn(`[/api/ler-comprovante-compra] Falha em ${model}:`, err);
      }
    }

    if (!rawText) {
      return NextResponse.json(
        {
          error:
            "Não consegui decifrar a imagem agora. Você pode preencher manualmente ou tentar outra foto mais nítida.",
        },
        { status: 422 }
      );
    }

    const parsed = JSON.parse(rawText) as {
      fornecedor: string;
      valor_total: number;
      data_compra: string;
      itens: {
        quantidade?: string;
        descricao: string;
        valor_unitario?: number | null;
        valor_total?: number | null;
      }[];
    };

    const checklist: ItemChecklistCompra[] = (parsed.itens || []).map(
      (it, idx) => {
        const qtdNum =
          parseFloat((it.quantidade || "1").replace(/[^\d.,]/g, "").replace(",", ".")) ||
          1;
        let unit =
          typeof it.valor_unitario === "number" && it.valor_unitario > 0
            ? it.valor_unitario
            : null;
        let total =
          typeof it.valor_total === "number" && it.valor_total > 0
            ? it.valor_total
            : null;

        if (unit !== null && total === null) {
          total = Math.round(unit * qtdNum * 100) / 100;
        } else if (total !== null && unit === null && qtdNum > 0) {
          unit = Math.round((total / qtdNum) * 100) / 100;
        }

        return {
          id: `chk-${Date.now()}-${idx}`,
          quantidade: it.quantidade?.trim() || undefined,
          descricao: it.descricao.trim(),
          valor_unitario: unit,
          valor_total: total,
          conferido: false,
        };
      }
    );

    const somaItens = checklist.reduce(
      (acc, i) => acc + (typeof i.valor_total === "number" ? i.valor_total : 0),
      0
    );
    const totalNota =
      Number(parsed.valor_total) > 0 ? Number(parsed.valor_total) : somaItens;

    const resumoTexto = checklist
      .map((i) => (i.quantidade ? `${i.quantidade} ${i.descricao}` : i.descricao))
      .join(" · ");

    const payload: RespostaLerComprovanteCompra = {
      fornecedor: parsed.fornecedor || "Fornecedor",
      valor_total: Math.round(totalNota * 100) / 100,
      data_compra:
        parsed.data_compra && /^\d{4}-\d{2}-\d{2}$/.test(parsed.data_compra)
          ? parsed.data_compra
          : dataAtual,
      itens_checklist: checklist,
      resumo_texto: resumoTexto || "Itens do comprovante",
    };

    return NextResponse.json(payload);
  } catch (error) {
    console.error("[/api/ler-comprovante-compra] Erro:", error);
    return NextResponse.json(
      { error: "Erro ao ler o comprovante com a IA." },
      { status: 500 }
    );
  }
}
