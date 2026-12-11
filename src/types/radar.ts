export interface CotacaoItem {
  simbolo: string;
  nome: string;
  valor: string;
  variacaoPct: number | null;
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
