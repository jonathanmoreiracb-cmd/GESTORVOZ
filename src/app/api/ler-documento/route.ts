import { NextResponse } from "next/server";
import { GoogleGenAI, Type } from "@google/genai";
import { getTodayISO } from "@/lib/format";
import type { ItemExtraidoVoz, RespostaProcessarVoz } from "@/types/finance";

export const runtime = "nodejs";

const GEMINI_MODELS = ["gemini-2.5-flash-lite", "gemini-2.5-flash"] as const;

const DOC_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    resumoDocumento: {
      type: Type.STRING,
      description:
        "Descrição curta do documento lido (ex: Boleto Fornecedor X, Comprovante Pix, Cupom Fiscal).",
    },
    itens: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          intencao: {
            type: Type.STRING,
            enum: ["receita", "despesa", "conta_pagar"],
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
            description: "YYYY-MM-DD",
          },
          forma_pagamento: { type: Type.STRING },
          natureza_custo: {
            type: Type.STRING,
            enum: ["fixo", "variavel"],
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
          "valor",
          "categoria",
          "status",
          "data_vencimento",
          "forma_pagamento",
          "escopo",
        ],
      },
    },
  },
  required: ["resumoDocumento", "itens"],
};

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const file = formData.get("documento");
    const dateField = formData.get("dataAtual");
    const escopoField = formData.get("escopoAtual");

    const dataAtual =
      typeof dateField === "string" && /^\d{4}-\d{2}-\d{2}$/.test(dateField)
        ? dateField
        : getTodayISO();
    const escopoAtual: "empresa" | "pessoal" =
      escopoField === "pessoal" ? "pessoal" : "empresa";

    if (!(file instanceof Blob) || file.size === 0) {
      return NextResponse.json(
        { error: "Envie uma foto de boleto, comprovante ou nota fiscal." },
        { status: 400 }
      );
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey || apiKey === "sua_chave_gemini_aqui") {
      return NextResponse.json(
        { error: "Configure GEMINI_API_KEY para leitura de documentos por câmera." },
        { status: 400 }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const base64 = buffer.toString("base64");
    const mimeType = (file.type || "image/jpeg").split(";")[0].trim();

    const ai = new GoogleGenAI({ apiKey });
    let rawText: string | undefined;

    const systemPrompt = `Você é o leitor óptico financeiro do GestorVoz (PT-BR). Hoje: ${dataAtual}. Contexto ativo: "${escopoAtual}".
Analise a imagem (boleto, nota fiscal, cupom, recibo ou comprovante Pix/cartão) e extraia o lançamento financeiro:
- Se for boleto a vencer: intencao="conta_pagar", status="pendente" (ou "atrasado" se vencimento < ${dataAtual}), forma_pagamento="Boleto".
- Se for comprovante de pagamento, recibo ou cupom fiscal já pago: intencao="despesa", status="pago".
- Se for comprovante de recebimento/venda: intencao="receita", status="pago".
- Extraia o valor exato em BRL (número), a data de vencimento/pagamento (YYYY-MM-DD, fallback ${dataAtual}), o nome limpo do beneficiário/estabelecimento em "titulo", a categoria mais adequada e escopo ("empresa" ou "pessoal").`;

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
                    text: "Leia este documento financeiro e extraia os dados estruturados.",
                  },
                ],
              },
            ],
            config: {
              systemInstruction: systemPrompt,
              responseMimeType: "application/json",
              responseSchema: DOC_SCHEMA,
              temperature: 0.1,
              maxOutputTokens: 512,
              thinkingConfig: { thinkingBudget: 0 },
            },
          }),
          new Promise<never>((_, reject) =>
            setTimeout(() => reject(new Error("Vision timeout")), 12000)
          ),
        ]);

        if (response.text) {
          rawText = response.text;
          break;
        }
      } catch (err) {
        console.warn(`[/api/ler-documento] Falha no modelo ${model}:`, err);
      }
    }

    if (!rawText) {
      return NextResponse.json(
        {
          error:
            "Não consegui ler os dados desta imagem. Tente uma foto mais nítida ou com melhor iluminação.",
        },
        { status: 422 }
      );
    }

    const parsed = JSON.parse(rawText) as {
      resumoDocumento: string;
      itens: Omit<ItemExtraidoVoz, "tempId">[];
    };

    const payload: RespostaProcessarVoz = {
      transcricao: parsed.resumoDocumento || "Documento lido pela câmera",
      modo: "comando",
      itens: (parsed.itens || []).map((item, idx) => ({
        ...item,
        tempId: `doc-${Date.now()}-${idx}`,
      })),
      fonte: "gemini",
    };

    return NextResponse.json(payload);
  } catch (error) {
    console.error("[/api/ler-documento] Erro:", error);
    return NextResponse.json(
      { error: "Erro ao processar a imagem do documento." },
      { status: 500 }
    );
  }
}
