import { NextResponse } from "next/server";
import { GoogleGenAI, Type } from "@google/genai";
import { getTodayISO } from "@/lib/format";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { answerCaixaFallback } from "@/lib/voice-fallback";
import type { Demanda, RespostaConsultaCaixa, Transacao } from "@/types/finance";

export const runtime = "nodejs";

const GEMINI_MODEL = "gemini-2.5-flash-lite";

const CONSULTA_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    resposta_curta: {
      type: Type.STRING,
      description:
        "Resposta executiva direta em 1 a 2 frases em Português do Brasil, citando os números exatos em R$.",
    },
    valor_destaque: {
      type: Type.NUMBER,
      nullable: true,
      description:
        "Valor principal em BRL que responde à pergunta (se aplicável).",
    },
    detalhes: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          label: { type: Type.STRING },
          valor: { type: Type.STRING },
        },
        required: ["label", "valor"],
      },
    },
  },
  required: ["resposta_curta", "detalhes"],
};

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      pergunta?: string;
      dataAtual?: string;
      saldoInicial?: number;
      transacoes?: Transacao[];
      demandas?: Demanda[];
    };

    const pergunta = (body.pergunta || "").trim();
    if (!pergunta) {
      return NextResponse.json(
        { error: "Envie uma pergunta para consultar o caixa." },
        { status: 400 }
      );
    }

    const dataAtual =
      body.dataAtual && /^\d{4}-\d{2}-\d{2}$/.test(body.dataAtual)
        ? body.dataAtual
        : getTodayISO();

    let saldoInicial = typeof body.saldoInicial === "number" ? body.saldoInicial : 0;
    let transacoes: Transacao[] = Array.isArray(body.transacoes)
      ? body.transacoes
      : [];
    let demandas: Demanda[] = Array.isArray(body.demandas) ? body.demandas : [];

    // Se Supabase estiver configurado e o usuário autenticado, prioriza os dados reais do banco
    const supabase = await createSupabaseServerClient();
    if (supabase) {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (user) {
        const [profileRes, txRes, demRes] = await Promise.all([
          supabase
            .from("profiles")
            .select("saldo_inicial")
            .eq("id", user.id)
            .maybeSingle(),
          supabase
            .from("transacoes")
            .select("*")
            .eq("user_id", user.id)
            .order("data_referencia", { ascending: false })
            .limit(300),
          supabase
            .from("demandas")
            .select("*")
            .eq("user_id", user.id)
            .order("created_at", { ascending: false })
            .limit(100),
        ]);

        if (profileRes.data) {
          saldoInicial = Number(profileRes.data.saldo_inicial) || 0;
        }
        if (txRes.data) {
          transacoes = txRes.data as Transacao[];
        }
        if (demRes.data) {
          demandas = demRes.data as Demanda[];
        }
      }
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey || apiKey === "sua_chave_gemini_aqui") {
      return NextResponse.json(
        answerCaixaFallback(pergunta, saldoInicial, transacoes, demandas)
      );
    }

    const ai = new GoogleGenAI({ apiKey });
    const resumoContexto = JSON.stringify({
      data_hoje: dataAtual,
      saldo_inicial: saldoInicial,
      transacoes: transacoes.map((t) => ({
        tipo: t.tipo,
        titulo: t.titulo,
        valor: Number(t.valor),
        categoria: t.categoria,
        forma_pagamento: t.forma_pagamento,
        status: t.status,
        data: t.data_referencia,
        natureza_custo: t.natureza_custo,
      })),
      demandas: demandas.map((d) => ({
        titulo: d.titulo,
        prioridade: d.prioridade,
        prazo: d.prazo,
        concluida: d.concluida,
      })),
    });

    const response = await ai.models.generateContent({
      model: GEMINI_MODEL,
      contents: [
        {
          role: "user",
          parts: [
            {
              text: `Dados financeiros da empresa:\n${resumoContexto}\n\nPergunta do empresário: "${pergunta}"`,
            },
          ],
        },
      ],
      config: {
        systemInstruction:
          "Você é o CFO digital do GestorVoz. Responda à pergunta do empresário usando APENAS os números fornecidos. Seja ultra-objetivo (1 a 2 frases) e use R$ no padrão brasileiro. Saldo atual = saldo_inicial + receitas pagas - despesas pagas. Inclua de 2 a 4 itens relevantes em 'detalhes'.",
        responseMimeType: "application/json",
        responseSchema: CONSULTA_SCHEMA,
        temperature: 0,
        maxOutputTokens: 384,
        thinkingConfig: { thinkingBudget: 0 },
      },
    });

    const raw = response.text;
    if (!raw) throw new Error("Resposta vazia do Gemini.");
    const parsed = JSON.parse(raw) as Omit<
      RespostaConsultaCaixa,
      "pergunta" | "fonte"
    >;

    const result: RespostaConsultaCaixa = {
      pergunta,
      resposta_curta: parsed.resposta_curta,
      valor_destaque:
        typeof parsed.valor_destaque === "number" ? parsed.valor_destaque : null,
      detalhes: parsed.detalhes || [],
      fonte: "gemini",
    };

    return NextResponse.json(result);
  } catch (error) {
    console.error("[/api/consultar-caixa] Erro:", error);
    return NextResponse.json(
      { error: "Erro ao consultar o caixa com a IA." },
      { status: 500 }
    );
  }
}
