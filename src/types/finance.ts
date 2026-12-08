export type TipoTransacao = "receita" | "despesa";
export type StatusTransacao = "pago" | "pendente";
export type OrigemRegistro = "voz" | "manual";
export type NaturezaCusto = "fixo" | "variavel";
export type PrioridadeDemanda = "alta" | "media" | "baixa";

export type IntencaoVozTipo = "receita" | "despesa" | "conta_pagar" | "demanda";

export type FormaPagamento =
  | "Pix"
  | "Cartão de Crédito"
  | "Cartão de Débito"
  | "Boleto"
  | "Dinheiro"
  | "Transferência";

export const CATEGORIAS_FINANCEIRAS = [
  "Vendas",
  "Serviços",
  "Fornecedores",
  "Impostos",
  "Folha",
  "Aluguel & Estrutura",
  "Sistemas & Assinaturas",
  "Marketing",
  "Operacional",
  "Financeiro",
  "Outros",
] as const;

export const FORMAS_PAGAMENTO: FormaPagamento[] = [
  "Pix",
  "Cartão de Crédito",
  "Cartão de Débito",
  "Boleto",
  "Dinheiro",
  "Transferência",
];

export interface Profile {
  id: string;
  nome_empresa: string;
  saldo_inicial: number;
  created_at: string;
}

export interface Transacao {
  id: string;
  user_id: string;
  tipo: TipoTransacao;
  titulo: string;
  valor: number;
  categoria: string;
  forma_pagamento: string;
  status: StatusTransacao;
  data_referencia: string; // YYYY-MM-DD
  origem: OrigemRegistro;
  natureza_custo?: NaturezaCusto | null;
  created_at: string;
}

export interface Demanda {
  id: string;
  user_id: string;
  titulo: string;
  prioridade: PrioridadeDemanda;
  prazo: string | null; // YYYY-MM-DD | null
  concluida: boolean;
  created_at: string;
}

/**
 * Item retornado pela IA Gemini em /api/processar-voz
 * pronto para revisão inline no Drawer de Confirmação Rápida.
 */
export interface ItemExtraidoVoz {
  tempId: string;
  intencao: IntencaoVozTipo;
  titulo: string;
  valor: number | null;
  categoria: string;
  status: "pago" | "pendente" | "atrasado";
  data_vencimento: string; // YYYY-MM-DD
  forma_pagamento: string;
  natureza_custo?: NaturezaCusto;
  prioridade?: PrioridadeDemanda;
}

export interface RespostaProcessarVoz {
  transcricao: string;
  modo: "comando" | "consulta";
  itens: ItemExtraidoVoz[];
  fonte: "gemini" | "fallback-local";
  aviso?: string;
}

export interface RespostaConsultaCaixa {
  pergunta: string;
  resposta_curta: string;
  valor_destaque?: number | null;
  detalhes: {
    label: string;
    valor: string;
  }[];
  fonte: "gemini" | "fallback-local";
}

export type AbaAtiva = "dashboard" | "fluxo" | "contas" | "demandas";
