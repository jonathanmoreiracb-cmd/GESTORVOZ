export interface CotacaoItem {
  simbolo: string;
  nome: string;
  valor: string;
  variacaoPct: number | null;
}

export interface DolarTempoReal {
  valor: number;
  valorFormatado: string;
  variacaoPct: number;
  maxima: string;
  minima: string;
  atualizadoHora: string;
}

export interface CotacoesTempoRealResponse {
  dolar: DolarTempoReal | null;
  cotacoes: CotacaoItem[];
  atualizadoEm: string;
}

export interface NoticiaExecutiva {
  id: string;
  titulo: string;
  fonte: string;
  link: string;
  publicadoEm: string;
  categoria: "Economia" | "Negócios" | "Tecnologia" | "Tributos" | "Mercado";
  impacto: string;
}

export interface RadarExecutivoData {
  atualizadoEm: string;
  resumoDoDia: string;
  cotacoes: CotacaoItem[];
  noticias: NoticiaExecutiva[];
  fonteIA: "gemini" | "fallback";
}
