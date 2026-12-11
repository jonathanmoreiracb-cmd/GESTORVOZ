export type TipoTransacao = "receita" | "despesa";
export type StatusTransacao = "pago" | "pendente";
export type OrigemRegistro = "voz" | "manual";
export type NaturezaCusto = "fixo" | "variavel";
export type PrioridadeDemanda = "alta" | "media" | "baixa";
export type EscopoVida = "empresa" | "pessoal";
export type FiltroEscopo = "empresa" | "pessoal" | "geral";

export type IntencaoVozTipo =
  | "receita"
  | "despesa"
  | "conta_pagar"
  | "demanda"
  | "nota";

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
  "Moradia",
  "Alimentação",
  "Saúde",
  "Lazer",
  "Educação",
  "Investimentos",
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
  saldo_inicial_pessoal?: number;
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
  escopo?: EscopoVida;
  recorrente?: boolean;
  created_at: string;
}

export interface Demanda {
  id: string;
  user_id: string;
  titulo: string;
  prioridade: PrioridadeDemanda;
  prazo: string | null; // YYYY-MM-DD | null
  concluida: boolean;
  escopo?: EscopoVida;
  created_at: string;
}

export interface NotaExecutiva {
  id: string;
  user_id: string;
  titulo: string;
  conteudo: string;
  tag: string;
  escopo?: EscopoVida;
  fixada: boolean;
  created_at: string;
}

export type CorNegocio = "sky" | "emerald" | "amber" | "violet" | "rose";
export type StatusEntrega = "aguardando" | "conferido" | "divergencia";

export interface Negocio {
  id: string;
  user_id: string;
  nome: string;
  segmento: string;
  cor: CorNegocio;
  created_at: string;
}

export interface ItemChecklistCompra {
  id: string;
  descricao: string;
  quantidade?: string;
  valor_unitario?: number | null;
  valor_total?: number | null;
  conferido: boolean;
}

export interface CompraPedido {
  id: string;
  user_id: string;
  negocio_id: string | null;
  negocio_nome: string;
  fornecedor: string;
  itens: string;
  itens_checklist?: ItemChecklistCompra[];
  valor: number;
  data_compra: string; // YYYY-MM-DD
  status_entrega: StatusEntrega;
  observacao_conferencia?: string | null;
  comprovante_url?: string | null;
  conferido_em?: string | null;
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
  escopo?: EscopoVida;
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

export type AbaAtiva = "dashboard" | "fluxo" | "contas" | "demandas" | "compras";
