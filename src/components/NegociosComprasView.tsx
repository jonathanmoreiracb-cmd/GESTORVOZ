"use client";

import { useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertTriangle,
  Camera,
  Check,
  CheckCircle2,
  Clock,
  Image as ImageIcon,
  Loader2,
  Package,
  Plus,
  Sparkles,
  Store,
  Trash2,
  X,
} from "lucide-react";
import type {
  CompraPedido,
  CorNegocio,
  ItemChecklistCompra,
  Negocio,
  StatusEntrega,
} from "@/types/finance";
import type { RespostaLerComprovanteCompra } from "@/app/api/ler-comprovante-compra/route";
import type { NovaCompraInput, NovoNegocioInput } from "@/hooks/useFinanceStore";
import {
  cn,
  formatBRL,
  formatDateShortBR,
  getTodayISO,
} from "@/lib/format";
import { compressImageForVision } from "@/lib/image-compress";

interface NegociosComprasViewProps {
  negocios: Negocio[];
  compras: CompraPedido[];
  onAdicionarNegocio: (input: NovoNegocioInput) => Promise<void> | void;
  onExcluirNegocio: (id: string) => void;
  onAdicionarCompra: (input: NovaCompraInput) => Promise<void> | void;
  onConferirCompra: (
    id: string,
    status: StatusEntrega,
    observacao?: string
  ) => void;
  onAlternarItemChecklist: (compraId: string, itemId: string) => void;
  onExcluirCompra: (id: string) => void;
}

const CONTEXTOS_RAPIDOS_IA = [
  "Peças de iPhone (telas, baterias, flex, conectores)",
  "Acessórios de celular (capas, películas, cabos, fontes)",
  "Material de obra (elétrica, hidráulica, acabamento)",
  "Ferramentas e insumos de bancada",
];

const COR_DOT: Record<CorNegocio, string> = {
  sky: "bg-sky-500",
  emerald: "bg-emerald-500",
  amber: "bg-amber-500",
  violet: "bg-violet-500",
  rose: "bg-rose-500",
};

const COR_BADGE: Record<CorNegocio, string> = {
  sky: "bg-sky-500/10 text-sky-700 dark:text-sky-300",
  emerald: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
  amber: "bg-amber-500/10 text-amber-700 dark:text-amber-300",
  violet: "bg-violet-500/10 text-violet-700 dark:text-violet-300",
  rose: "bg-rose-500/10 text-rose-700 dark:text-rose-300",
};

function parseQtdNumerica(qtd?: string): number {
  if (!qtd) return 1;
  const n = parseFloat(qtd.replace(/[^\d.,]/g, "").replace(",", "."));
  return !Number.isNaN(n) && n > 0 ? n : 1;
}

export function NegociosComprasView({
  negocios,
  compras,
  onAdicionarNegocio,
  onExcluirNegocio,
  onAdicionarCompra,
  onConferirCompra,
  onAlternarItemChecklist,
  onExcluirCompra,
}: NegociosComprasViewProps) {
  const [negocioFiltro, setNegocioFiltro] = useState<string>("todos");
  const [statusFiltro, setStatusFiltro] = useState<"todos" | StatusEntrega>(
    "aguardando"
  );

  // Modal Novo Negócio
  const [modalNegocio, setModalNegocio] = useState(false);
  const [negNome, setNegNome] = useState("");
  const [negSegmento, setNegSegmento] = useState("");
  const [negCor, setNegCor] = useState<CorNegocio>("sky");

  // Modal Foto + Contexto para a IA (ajuda a ler recibo escrito à mão)
  const [modalFotoIA, setModalFotoIA] = useState(false);
  const [contextoNotaIA, setContextoNotaIA] = useState("");
  const [negocioFotoId, setNegocioFotoId] = useState<string>("");

  // Modal Nova Compra
  const [modalCompra, setModalCompra] = useState(false);
  const [cmpNegocioId, setCmpNegocioId] = useState<string>("");
  const [cmpFornecedor, setCmpFornecedor] = useState("");
  const [cmpItens, setCmpItens] = useState("");
  const [cmpChecklist, setCmpChecklist] = useState<ItemChecklistCompra[]>([]);
  const [novoItemChecklist, setNovoItemChecklist] = useState("");
  const [cmpValor, setCmpValor] = useState("");
  const [cmpData, setCmpData] = useState(getTodayISO());
  const [cmpArquivo, setCmpArquivo] = useState<File | null>(null);
  const [cmpPreview, setCmpPreview] = useState<string | null>(null);
  const [cmpLancarCaixa, setCmpLancarCaixa] = useState(true);
  const [salvandoCompra, setSalvandoCompra] = useState(false);
  const [lendoComprovanteIA, setLendoComprovanteIA] = useState(false);

  // Divergência inline + Lightbox da foto do comprovante
  const [divergenciaId, setDivergenciaId] = useState<string | null>(null);
  const [divergenciaTexto, setDivergenciaTexto] = useState("");
  const [fotoAmpliada, setFotoAmpliada] = useState<string | null>(null);

  const cameraIARef = useRef<HTMLInputElement | null>(null);

  const corPorNegocio = useMemo(() => {
    const map = new Map<string, CorNegocio>();
    for (const n of negocios) map.set(n.id, n.cor);
    return map;
  }, [negocios]);

  const comprasPorNegocio = useMemo(() => {
    if (negocioFiltro === "todos") return compras;
    return compras.filter((c) => c.negocio_id === negocioFiltro);
  }, [compras, negocioFiltro]);

  const comprasFiltradas = useMemo(() => {
    if (statusFiltro === "todos") return comprasPorNegocio;
    return comprasPorNegocio.filter((c) => c.status_entrega === statusFiltro);
  }, [comprasPorNegocio, statusFiltro]);

  const resumo = useMemo(() => {
    let totalInvestido = 0;
    let totalAguardando = 0;
    let qtdAguardando = 0;
    let qtdDivergencia = 0;

    for (const c of comprasPorNegocio) {
      const v = Number(c.valor) || 0;
      totalInvestido += v;
      if (c.status_entrega === "aguardando") {
        totalAguardando += v;
        qtdAguardando += 1;
      } else if (c.status_entrega === "divergencia") {
        qtdDivergencia += 1;
      }
    }

    return { totalInvestido, totalAguardando, qtdAguardando, qtdDivergencia };
  }, [comprasPorNegocio]);

  function abrirModalCompra(prefill?: {
    negocioId?: string;
    fornecedor?: string;
    itens?: string;
    checklist?: ItemChecklistCompra[];
    valor?: string;
    data?: string;
    file?: File | null;
  }) {
    const defaultNegId =
      prefill?.negocioId ||
      (negocioFiltro !== "todos" ? negocioFiltro : negocios[0]?.id || "");
    setCmpNegocioId(defaultNegId);
    setCmpFornecedor(prefill?.fornecedor || "");
    setCmpItens(prefill?.itens || "");
    setCmpChecklist(prefill?.checklist || []);
    setNovoItemChecklist("");
    setCmpValor(prefill?.valor || "");
    setCmpData(prefill?.data || getTodayISO());
    setCmpArquivo(prefill?.file || null);
    if (prefill?.file) {
      setCmpPreview(URL.createObjectURL(prefill.file));
    } else {
      setCmpPreview(null);
    }
    setCmpLancarCaixa(true);
    setModalCompra(true);
  }

  function abrirModalFotoComContexto() {
    const defaultNegId =
      negocioFiltro !== "todos" ? negocioFiltro : negocios[0]?.id || "";
    setNegocioFotoId(defaultNegId);
    setModalFotoIA(true);
  }

  async function handleFotoComprovanteIA(
    e: React.ChangeEvent<HTMLInputElement>
  ) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setLendoComprovanteIA(true);
    try {
      const comprimida = await compressImageForVision(file);
      const negObj = negocios.find((n) => n.id === negocioFotoId);
      const formData = new FormData();
      formData.append("documento", comprimida, "comprovante.jpg");
      formData.append("dataAtual", getTodayISO());
      if (contextoNotaIA.trim()) {
        formData.append("contexto", contextoNotaIA.trim());
      }
      if (negObj?.nome) {
        formData.append("negocioNome", negObj.nome);
      }

      const res = await fetch("/api/ler-comprovante-compra", {
        method: "POST",
        body: formData,
      });

      setModalFotoIA(false);

      if (res.ok) {
        const data = (await res.json()) as RespostaLerComprovanteCompra;
        abrirModalCompra({
          negocioId: negocioFotoId,
          fornecedor: data.fornecedor || "",
          itens: data.resumo_texto || "",
          checklist: data.itens_checklist || [],
          valor: data.valor_total ? String(data.valor_total) : "",
          data: data.data_compra || getTodayISO(),
          file,
        });
      } else {
        abrirModalCompra({ negocioId: negocioFotoId, file });
      }
    } catch {
      setModalFotoIA(false);
      abrirModalCompra({ negocioId: negocioFotoId, file });
    } finally {
      setLendoComprovanteIA(false);
    }
  }

  async function handleSalvarNegocio(e: React.FormEvent) {
    e.preventDefault();
    if (!negNome.trim()) return;
    await onAdicionarNegocio({
      nome: negNome.trim(),
      segmento: negSegmento.trim() || "Empresa",
      cor: negCor,
    });
    setNegNome("");
    setNegSegmento("");
    setModalNegocio(false);
  }

  async function handleSalvarCompra(e: React.FormEvent) {
    e.preventDefault();
    const resumoFinal =
      cmpChecklist.length > 0
        ? cmpChecklist
            .map((i) =>
              i.quantidade ? `${i.quantidade} ${i.descricao}` : i.descricao
            )
            .join(" · ")
        : cmpItens.trim();
    if (!cmpFornecedor.trim() || !resumoFinal) return;

    setSalvandoCompra(true);
    try {
      const negObj = negocios.find((n) => n.id === cmpNegocioId);
      const valNum = parseFloat(cmpValor.replace(",", ".")) || 0;

      await onAdicionarCompra({
        negocio_id: negObj?.id ?? null,
        negocio_nome: negObj?.nome ?? "Geral",
        fornecedor: cmpFornecedor.trim(),
        itens: resumoFinal,
        itens_checklist: cmpChecklist.length > 0 ? cmpChecklist : undefined,
        valor: valNum,
        data_compra: cmpData,
        comprovanteFile: cmpArquivo,
        lancarNoFinanceiro: cmpLancarCaixa,
      });

      setModalCompra(false);
      setStatusFiltro("aguardando");
    } finally {
      setSalvandoCompra(false);
    }
  }

  return (
    <div className="space-y-5">
      {/* Input oculto para Foto do Comprovante + IA */}
      <input
        ref={cameraIARef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={handleFotoComprovanteIA}
        className="hidden"
      />

      {/* Cabeçalho + Ações */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold tracking-tight text-zinc-950 dark:text-white">
            Negócios, Compras &amp; Peças
          </h2>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Anexe comprovantes por loja/obra e confira a chegada em 1 toque
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={lendoComprovanteIA}
            onClick={abrirModalFotoComContexto}
            className="touch-manipulation inline-flex items-center gap-1.5 rounded-full border border-sky-500/25 bg-sky-500/10 px-3.5 py-2 text-xs font-semibold text-sky-700 transition active:scale-95 hover:bg-sky-500/15 disabled:opacity-50 dark:text-sky-300"
          >
            {lendoComprovanteIA ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Camera className="h-3.5 w-3.5" />
            )}
            <span>{lendoComprovanteIA ? "Lendo..." : "Foto Comprovante"}</span>
          </button>

          <button
            type="button"
            onClick={() => abrirModalCompra()}
            className="touch-manipulation inline-flex items-center gap-1.5 rounded-full bg-zinc-950 px-3.5 py-2 text-xs font-semibold text-white transition active:scale-95 hover:bg-zinc-800 dark:bg-white dark:text-zinc-950"
          >
            <Plus className="h-3.5 w-3.5" />
            Nova Compra
          </button>
        </div>
      </div>

      {/* Barra de Negócios / Unidades */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        <button
          type="button"
          onClick={() => setNegocioFiltro("todos")}
          className={cn(
            "shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition",
            negocioFiltro === "todos"
              ? "border-zinc-950 bg-zinc-950 text-white dark:border-white dark:bg-white dark:text-zinc-950"
              : "border-black/[0.07] bg-white text-zinc-600 hover:bg-zinc-50 dark:border-white/[0.08] dark:bg-[#121215] dark:text-zinc-300"
          )}
        >
          Todos os negócios
        </button>

        {negocios.map((neg) => (
          <div
            key={neg.id}
            className={cn(
              "inline-flex shrink-0 items-center gap-1.5 rounded-full border py-1.5 pl-3 pr-2 text-xs font-semibold transition",
              negocioFiltro === neg.id
                ? "border-zinc-950 bg-zinc-950 text-white dark:border-white dark:bg-white dark:text-zinc-950"
                : "border-black/[0.07] bg-white text-zinc-700 hover:bg-zinc-50 dark:border-white/[0.08] dark:bg-[#121215] dark:text-zinc-200"
            )}
          >
            <button
              type="button"
              onClick={() => setNegocioFiltro(neg.id)}
              className="inline-flex items-center gap-1.5"
            >
              <span className={cn("h-2 w-2 rounded-full", COR_DOT[neg.cor])} />
              <span>{neg.nome}</span>
            </button>
            {negocioFiltro === neg.id && (
              <button
                type="button"
                onClick={() => {
                  onExcluirNegocio(neg.id);
                  setNegocioFiltro("todos");
                }}
                title="Remover negócio"
                className="ml-0.5 rounded-full p-0.5 opacity-60 hover:opacity-100"
              >
                <X className="h-3 w-3" />
              </button>
            )}
          </div>
        ))}

        <button
          type="button"
          onClick={() => setModalNegocio(true)}
          className="inline-flex shrink-0 items-center gap-1 rounded-full border border-dashed border-zinc-300 px-3 py-1.5 text-xs font-medium text-zinc-500 transition hover:border-zinc-500 hover:text-zinc-900 dark:border-zinc-700 dark:text-zinc-400 dark:hover:text-zinc-100"
        >
          <Plus className="h-3 w-3" />
          Negócio
        </button>
      </div>

      {/* Cards de Resumo (Total Investido + Aguardando Chegada) */}
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-3xl border border-black/[0.06] bg-white p-4 dark:border-white/[0.08] dark:bg-[#121215]">
          <div className="flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400">
            <span>Total Comprado</span>
            <Store className="h-4 w-4 text-sky-500" />
          </div>
          <p className="mt-2 tabular-nums text-xl font-semibold tracking-tight text-zinc-950 dark:text-white">
            {formatBRL(resumo.totalInvestido)}
          </p>
          <p className="mt-0.5 text-[11px] text-zinc-400">
            {comprasPorNegocio.length} pedido(s) registrado(s)
          </p>
        </div>

        <div className="rounded-3xl border border-amber-500/20 bg-white p-4 dark:border-amber-400/15 dark:bg-[#121215]">
          <div className="flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400">
            <span>Aguardando Chegada</span>
            <Package className="h-4 w-4 text-amber-500" />
          </div>
          <p className="mt-2 tabular-nums text-xl font-semibold tracking-tight text-amber-600 dark:text-amber-400">
            {formatBRL(resumo.totalAguardando)}
          </p>
          <p className="mt-0.5 text-[11px] text-zinc-400">
            {resumo.qtdAguardando} pedido(s) pendente(s)
            {resumo.qtdDivergencia > 0
              ? ` · ${resumo.qtdDivergencia} divergência`
              : ""}
          </p>
        </div>
      </div>

      {/* Filtro de Status de Conferência */}
      <div className="inline-flex rounded-full border border-black/[0.06] bg-white p-1 dark:border-white/[0.08] dark:bg-[#121215]">
        {(
          [
            ["aguardando", `Aguardando (${resumo.qtdAguardando})`],
            ["conferido", "Conferidos"],
            ["divergencia", "Divergência"],
            ["todos", "Todos"],
          ] as ["todos" | StatusEntrega, string][]
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setStatusFiltro(key)}
            className={cn(
              "rounded-full px-3 py-1.5 text-xs font-semibold transition",
              statusFiltro === key
                ? "bg-zinc-950 text-white dark:bg-white dark:text-zinc-950"
                : "text-zinc-500 hover:text-zinc-900 dark:text-zinc-400"
            )}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Lista de Compras & Peças */}
      {comprasFiltradas.length === 0 ? (
        <div className="rounded-3xl border border-black/[0.06] bg-white px-6 py-12 text-center dark:border-white/[0.08] dark:bg-[#121215]">
          <Package className="mx-auto h-7 w-7 text-zinc-300 dark:text-zinc-700" />
          <p className="mt-2 text-sm font-medium text-zinc-700 dark:text-zinc-300">
            Nenhum pedido nesta fila
          </p>
          <p className="mt-1 text-xs text-zinc-400">
            Toque em <strong>Foto Comprovante</strong> ou{" "}
            <strong>+ Nova Compra</strong> para registrar peças ou materiais.
          </p>
        </div>
      ) : (
        <div className="grid gap-3 lg:grid-cols-2">
          {comprasFiltradas.map((compra) => {
            const cor = compra.negocio_id
              ? corPorNegocio.get(compra.negocio_id) || "sky"
              : "sky";

            return (
              <div
                key={compra.id}
                className="flex flex-col justify-between rounded-3xl border border-black/[0.06] bg-white p-4 shadow-[0_2px_10px_rgba(15,23,42,0.03)] dark:border-white/[0.08] dark:bg-[#121215]"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={cn(
                          "rounded-full px-2.5 py-0.5 text-[10px] font-semibold",
                          COR_BADGE[cor]
                        )}
                      >
                        {compra.negocio_nome}
                      </span>

                      {compra.status_entrega === "aguardando" && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/10 px-2 py-0.5 text-[10px] font-semibold text-amber-700 dark:text-amber-400">
                          <Clock className="h-2.5 w-2.5" />
                          Aguardando chegada
                        </span>
                      )}
                      {compra.status_entrega === "conferido" && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-400">
                          <CheckCircle2 className="h-2.5 w-2.5" />
                          Conferido
                        </span>
                      )}
                      {compra.status_entrega === "divergencia" && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/10 px-2 py-0.5 text-[10px] font-semibold text-rose-700 dark:text-rose-400">
                          <AlertTriangle className="h-2.5 w-2.5" />
                          Divergência
                        </span>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => onExcluirCompra(compra.id)}
                      title="Excluir compra"
                      className="rounded-full p-1 text-zinc-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/10"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <div className="mt-3 flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="text-sm font-semibold text-zinc-950 dark:text-white">
                        {compra.fornecedor}
                      </h3>
                      {(!compra.itens_checklist ||
                        compra.itens_checklist.length === 0) && (
                        <p className="mt-0.5 text-xs leading-relaxed text-zinc-600 dark:text-zinc-300">
                          {compra.itens}
                        </p>
                      )}
                      <p className="mt-0.5 text-[11px] text-zinc-400">
                        Compra em {formatDateShortBR(compra.data_compra)}
                      </p>
                    </div>

                    <div className="shrink-0 text-right">
                      <p className="tabular-nums text-base font-semibold text-zinc-950 dark:text-white">
                        {formatBRL(compra.valor)}
                      </p>
                      {compra.comprovante_url && (
                        <button
                          type="button"
                          onClick={() =>
                            setFotoAmpliada(compra.comprovante_url || null)
                          }
                          className="mt-1.5 inline-flex items-center gap-1 rounded-full border border-sky-500/25 bg-sky-500/10 px-2.5 py-1 text-[10px] font-semibold text-sky-700 hover:bg-sky-500/15 dark:text-sky-300"
                        >
                          <ImageIcon className="h-3 w-3" />
                          Ver comprovante
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Checklist interativo dos itens da nota (dando check conforme chega!) */}
                  {compra.itens_checklist &&
                    compra.itens_checklist.length > 0 && (
                      <div className="mt-3 rounded-2xl border border-black/[0.05] bg-zinc-50/80 p-3 dark:border-white/[0.06] dark:bg-zinc-900/60">
                        <div className="mb-2 flex items-center justify-between text-[10px] font-semibold text-zinc-500 dark:text-zinc-400">
                          <span>Conferência dos itens da nota</span>
                          <span className="tabular-nums">
                            {
                              compra.itens_checklist.filter((i) => i.conferido)
                                .length
                            }
                            /{compra.itens_checklist.length} conferido(s)
                          </span>
                        </div>
                        <div className="mb-2.5 h-1.5 w-full overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-sky-500 to-emerald-500 transition-all duration-300"
                            style={{
                              width: `${Math.round(
                                (compra.itens_checklist.filter(
                                  (i) => i.conferido
                                ).length /
                                  compra.itens_checklist.length) *
                                  100
                              )}%`,
                            }}
                          />
                        </div>
                        <ul className="space-y-1.5">
                          {compra.itens_checklist.map((item) => {
                            const qtdNum = parseQtdNumerica(item.quantidade);
                            const totalItem =
                              typeof item.valor_total === "number"
                                ? item.valor_total
                                : typeof item.valor_unitario === "number"
                                  ? item.valor_unitario * qtdNum
                                  : null;
                            const unitItem =
                              typeof item.valor_unitario === "number"
                                ? item.valor_unitario
                                : totalItem !== null && qtdNum > 0
                                  ? totalItem / qtdNum
                                  : null;

                            return (
                              <li key={item.id}>
                                <button
                                  type="button"
                                  onClick={() =>
                                    onAlternarItemChecklist(compra.id, item.id)
                                  }
                                  className="touch-manipulation flex w-full items-start justify-between gap-2.5 rounded-xl px-1.5 py-1.5 text-left transition hover:bg-white/80 dark:hover:bg-zinc-800/70"
                                >
                                  <span className="flex min-w-0 items-start gap-2.5">
                                    <span
                                      className={cn(
                                        "mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-md border transition",
                                        item.conferido
                                          ? "border-emerald-500 bg-emerald-500 text-white"
                                          : "border-zinc-300 bg-white dark:border-zinc-600 dark:bg-zinc-900"
                                      )}
                                    >
                                      {item.conferido && (
                                        <Check className="h-3 w-3" />
                                      )}
                                    </span>
                                    <span
                                      className={cn(
                                        "text-xs leading-snug",
                                        item.conferido
                                          ? "text-zinc-400 line-through"
                                          : "font-medium text-zinc-800 dark:text-zinc-200"
                                      )}
                                    >
                                      {item.quantidade && (
                                        <strong className="mr-1 text-sky-600 dark:text-sky-400">
                                          {item.quantidade}
                                        </strong>
                                      )}
                                      {item.descricao}
                                    </span>
                                  </span>

                                  {totalItem !== null && (
                                    <span className="shrink-0 text-right tabular-nums">
                                      <span
                                        className={cn(
                                          "block text-xs font-semibold",
                                          item.conferido
                                            ? "text-zinc-400 line-through"
                                            : "text-zinc-900 dark:text-zinc-100"
                                        )}
                                      >
                                        {formatBRL(totalItem)}
                                      </span>
                                      {unitItem !== null && (
                                        <span className="block text-[10px] text-zinc-400">
                                          {formatBRL(unitItem)}/un
                                        </span>
                                      )}
                                    </span>
                                  )}
                                </button>
                              </li>
                            );
                          })}
                        </ul>

                        {/* Total da Nota no rodapé do checklist */}
                        <div className="mt-2.5 flex items-center justify-between border-t border-black/[0.06] pt-2 text-xs dark:border-white/[0.08]">
                          <span className="font-semibold text-zinc-500 dark:text-zinc-400">
                            Total da Nota
                          </span>
                          <span className="tabular-nums font-bold text-zinc-950 dark:text-white">
                            {formatBRL(compra.valor)}
                          </span>
                        </div>
                      </div>
                    )}

                  {compra.observacao_conferencia && (
                    <p
                      className={cn(
                        "mt-2.5 rounded-xl px-3 py-2 text-[11px]",
                        compra.status_entrega === "divergencia"
                          ? "bg-rose-50 text-rose-700 dark:bg-rose-500/10 dark:text-rose-300"
                          : "bg-zinc-50 text-zinc-600 dark:bg-zinc-900 dark:text-zinc-300"
                      )}
                    >
                      {compra.observacao_conferencia}
                    </p>
                  )}

                  {/* Input inline de divergência */}
                  {divergenciaId === compra.id && (
                    <div className="mt-3 flex items-center gap-2">
                      <input
                        type="text"
                        value={divergenciaTexto}
                        onChange={(e) => setDivergenciaTexto(e.target.value)}
                        placeholder="Ex: Faltou 1 tela 14 Pro — cobrar fornecedor"
                        className="flex-1 rounded-xl border border-rose-500/30 bg-zinc-50 px-3 py-2 text-xs text-zinc-900 focus:outline-none dark:bg-zinc-900 dark:text-zinc-100"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          onConferirCompra(
                            compra.id,
                            "divergencia",
                            divergenciaTexto.trim() ||
                              "Peça faltando ou com defeito na conferência."
                          );
                          setDivergenciaId(null);
                          setDivergenciaTexto("");
                        }}
                        className="rounded-xl bg-rose-600 px-3 py-2 text-xs font-semibold text-white"
                      >
                        Salvar
                      </button>
                    </div>
                  )}
                </div>

                {/* Botões de Conferência de Chegada */}
                <div className="mt-4 flex items-center gap-2 border-t border-black/[0.05] pt-3 dark:border-white/[0.06]">
                  {compra.status_entrega !== "conferido" ? (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          onConferirCompra(
                            compra.id,
                            "conferido",
                            "Recebido e conferido sem pendências."
                          )
                        }
                        className="touch-manipulation inline-flex flex-1 items-center justify-center gap-1.5 rounded-full bg-zinc-950 py-2 text-xs font-semibold text-white transition active:scale-[0.98] hover:bg-zinc-800 dark:bg-white dark:text-zinc-950"
                      >
                        <Check className="h-3.5 w-3.5" />
                        Conferir chegada
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setDivergenciaId(
                            divergenciaId === compra.id ? null : compra.id
                          );
                          const faltantes = (compra.itens_checklist || [])
                            .filter((i) => !i.conferido)
                            .map((i) =>
                              i.quantidade
                                ? `${i.quantidade} ${i.descricao}`
                                : i.descricao
                            );
                          setDivergenciaTexto(
                            compra.observacao_conferencia ||
                              (faltantes.length > 0
                                ? `Faltou na entrega: ${faltantes.join(", ")}`
                                : "")
                          );
                        }}
                        className="touch-manipulation inline-flex items-center justify-center gap-1 rounded-full border border-rose-500/25 bg-rose-500/10 px-3 py-2 text-xs font-semibold text-rose-600 transition hover:bg-rose-500/15 dark:text-rose-400"
                      >
                        <AlertTriangle className="h-3.5 w-3.5" />
                        Faltou item
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onConferirCompra(compra.id, "aguardando")}
                      className="text-[11px] font-medium text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200"
                    >
                      Reabrir como aguardando
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal: Foto do Comprovante + Contexto para a IA (decifra letra à mão!) */}
      <AnimatePresence>
        {modalFotoIA && (
          <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => !lendoComprovanteIA && setModalFotoIA(false)}
              className="fixed inset-0 bg-black/45 backdrop-blur-xs"
            />
            <motion.div
              initial={{ y: 36, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 36, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="pb-safe relative z-10 w-full max-w-md rounded-t-[28px] border border-black/[0.08] bg-white p-5 shadow-2xl dark:border-white/[0.1] dark:bg-[#121215] sm:rounded-[28px]"
            >
              <div className="mb-4 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="flex h-8 w-8 items-center justify-center rounded-full bg-sky-500/10 text-sky-600 dark:text-sky-400">
                    <Sparkles className="h-4 w-4" />
                  </div>
                  <div>
                    <h3 className="text-base font-semibold text-zinc-950 dark:text-white">
                      Ler Recibo / Nota com IA
                    </h3>
                    <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                      Dê uma dica rápida para a IA decifrar até letra à mão
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={lendoComprovanteIA}
                  onClick={() => setModalFotoIA(false)}
                  className="rounded-full p-1.5 text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="space-y-3.5">
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-zinc-500">
                    Para qual negócio é esta compra?
                  </label>
                  <select
                    value={negocioFotoId}
                    onChange={(e) => setNegocioFotoId(e.target.value)}
                    className="w-full rounded-2xl border border-black/[0.08] bg-zinc-50 px-3.5 py-2.5 text-sm font-medium text-zinc-900 focus:outline-none dark:border-white/[0.08] dark:bg-zinc-900 dark:text-zinc-100"
                  >
                    {negocios.length === 0 && <option value="">Geral</option>}
                    {negocios.map((n) => (
                      <option key={n.id} value={n.id}>
                        {n.nome}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-medium text-zinc-500">
                    O que tem nesta nota? (Direção para a IA)
                  </label>
                  <textarea
                    rows={2}
                    value={contextoNotaIA}
                    onChange={(e) => setContextoNotaIA(e.target.value)}
                    placeholder="Ex: Peças de iPhone 13 e 14 Pro, telas, baterias e cola para assistência..."
                    className="w-full resize-none rounded-2xl border border-black/[0.08] bg-zinc-50 px-3.5 py-2.5 text-base text-zinc-900 placeholder:text-zinc-400 focus:border-sky-500 focus:outline-none dark:border-white/[0.08] dark:bg-zinc-900 dark:text-zinc-100 sm:text-sm"
                  />
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {CONTEXTOS_RAPIDOS_IA.map((dica) => (
                      <button
                        key={dica}
                        type="button"
                        onClick={() => setContextoNotaIA(dica)}
                        className="rounded-full border border-black/[0.07] bg-zinc-50 px-2.5 py-1 text-[10px] font-medium text-zinc-600 transition hover:border-sky-500/40 hover:text-sky-700 dark:border-white/[0.08] dark:bg-zinc-900 dark:text-zinc-300"
                      >
                        {dica.split("(")[0].trim()}
                      </button>
                    ))}
                  </div>
                </div>

                <button
                  type="button"
                  disabled={lendoComprovanteIA}
                  onClick={() => cameraIARef.current?.click()}
                  className="touch-manipulation inline-flex w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-sky-500 via-blue-600 to-indigo-600 py-3.5 text-sm font-semibold text-white shadow-[0_10px_24px_rgba(37,99,235,0.28)] transition active:scale-[0.98] disabled:opacity-60"
                >
                  {lendoComprovanteIA ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Lendo nota e montando checklist...</span>
                    </>
                  ) : (
                    <>
                      <Camera className="h-4 w-4" />
                      <span>Tirar Foto / Escolher Comprovante</span>
                    </>
                  )}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Modal: Cadastrar Novo Negócio / Loja / Obra */}
      <AnimatePresence>
        {modalNegocio && (
          <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setModalNegocio(false)}
              className="fixed inset-0 bg-black/45 backdrop-blur-xs"
            />
            <motion.div
              initial={{ y: 36, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 36, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="pb-safe relative z-10 w-full max-w-md rounded-t-[28px] border border-black/[0.08] bg-white p-5 shadow-2xl dark:border-white/[0.1] dark:bg-[#121215] sm:rounded-[28px]"
            >
              <div className="mb-4 flex items-center justify-between">
                <h3 className="text-base font-semibold text-zinc-950 dark:text-white">
                  Cadastrar Negócio / Unidade
                </h3>
                <button
                  type="button"
                  onClick={() => setModalNegocio(false)}
                  className="rounded-full p-1.5 text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <form onSubmit={handleSalvarNegocio} className="space-y-3.5">
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-zinc-500">
                    Nome da Loja / Empresa / Obra
                  </label>
                  <input
                    type="text"
                    required
                    value={negNome}
                    onChange={(e) => setNegNome(e.target.value)}
                    placeholder="Ex: Fitch Tecnologia, Assistência, Obra Centro..."
                    className="w-full rounded-2xl border border-black/[0.08] bg-zinc-50 px-3.5 py-3 text-base text-zinc-900 focus:outline-none dark:border-white/[0.08] dark:bg-zinc-900 dark:text-zinc-100 sm:text-sm"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-medium text-zinc-500">
                    Segmento / Cidade (opcional)
                  </label>
                  <input
                    type="text"
                    value={negSegmento}
                    onChange={(e) => setNegSegmento(e.target.value)}
                    placeholder="Ex: Loja iPhone · Angra"
                    className="w-full rounded-2xl border border-black/[0.08] bg-zinc-50 px-3.5 py-3 text-base text-zinc-900 focus:outline-none dark:border-white/[0.08] dark:bg-zinc-900 dark:text-zinc-100 sm:text-sm"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-[11px] font-medium text-zinc-500">
                    Cor de identificação
                  </label>
                  <div className="flex items-center gap-2.5">
                    {(
                      ["sky", "violet", "amber", "emerald", "rose"] as CorNegocio[]
                    ).map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setNegCor(c)}
                        className={cn(
                          "h-7 w-7 rounded-full transition",
                          COR_DOT[c],
                          negCor === c
                            ? "ring-2 ring-zinc-950 ring-offset-2 dark:ring-white dark:ring-offset-[#121215]"
                            : "opacity-60 hover:opacity-100"
                        )}
                      />
                    ))}
                  </div>
                </div>

                <button
                  type="submit"
                  className="mt-2 w-full rounded-full bg-zinc-950 py-3 text-sm font-semibold text-white hover:bg-zinc-800 dark:bg-white dark:text-zinc-950"
                >
                  Salvar negócio
                </button>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Modal: Nova Compra / Peças + Comprovante */}
      <AnimatePresence>
        {modalCompra && (
          <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setModalCompra(false)}
              className="fixed inset-0 bg-black/45 backdrop-blur-xs"
            />
            <motion.div
              initial={{ y: 36, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 36, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="pb-safe relative z-10 max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-t-[28px] border border-black/[0.08] bg-white p-5 shadow-2xl dark:border-white/[0.1] dark:bg-[#121215] sm:rounded-[28px]"
            >
              <div className="mb-4 flex items-center justify-between">
                <h3 className="text-base font-semibold text-zinc-950 dark:text-white">
                  Registrar Compra / Peças
                </h3>
                <button
                  type="button"
                  onClick={() => setModalCompra(false)}
                  className="rounded-full p-1.5 text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <form onSubmit={handleSalvarCompra} className="space-y-3.5">
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-zinc-500">
                    Para qual negócio?
                  </label>
                  <select
                    value={cmpNegocioId}
                    onChange={(e) => setCmpNegocioId(e.target.value)}
                    className="w-full rounded-2xl border border-black/[0.08] bg-zinc-50 px-3.5 py-2.5 text-sm font-medium text-zinc-900 focus:outline-none dark:border-white/[0.08] dark:bg-zinc-900 dark:text-zinc-100"
                  >
                    {negocios.length === 0 && (
                      <option value="">Geral (cadastre um negócio acima)</option>
                    )}
                    {negocios.map((n) => (
                      <option key={n.id} value={n.id}>
                        {n.nome}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-medium text-zinc-500">
                    Fornecedor / Distribuidora
                  </label>
                  <input
                    type="text"
                    required
                    value={cmpFornecedor}
                    onChange={(e) => setCmpFornecedor(e.target.value)}
                    placeholder="Ex: Distribuidora Tech Parts SP"
                    className="w-full rounded-2xl border border-black/[0.08] bg-zinc-50 px-3.5 py-2.5 text-base text-zinc-900 focus:outline-none dark:border-white/[0.08] dark:bg-zinc-900 dark:text-zinc-100 sm:text-sm"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-medium text-zinc-500">
                    Checklist de Peças / Materiais (para conferir na chegada)
                  </label>

                  {cmpChecklist.length > 0 ? (
                    <div className="space-y-2.5 rounded-2xl border border-black/[0.06] bg-zinc-50 p-3 dark:border-white/[0.08] dark:bg-zinc-900">
                      {cmpChecklist.map((item, idx) => {
                        const qtdNum = parseQtdNumerica(item.quantidade);
                        const subtotal =
                          typeof item.valor_total === "number"
                            ? item.valor_total
                            : typeof item.valor_unitario === "number"
                              ? item.valor_unitario * qtdNum
                              : 0;

                        const atualizarLinha = (
                          patch: Partial<ItemChecklistCompra>
                        ) => {
                          setCmpChecklist((prev) => {
                            const next = prev.map((it, i) => {
                              if (i !== idx) return it;
                              const merged = { ...it, ...patch };
                              const q = parseQtdNumerica(merged.quantidade);
                              if (
                                patch.valor_unitario !== undefined ||
                                patch.quantidade !== undefined
                              ) {
                                const u = merged.valor_unitario ?? 0;
                                merged.valor_total =
                                  u > 0 ? Math.round(q * u * 100) / 100 : null;
                              }
                              return merged;
                            });
                            const soma = next.reduce(
                              (acc, it) => acc + (it.valor_total || 0),
                              0
                            );
                            if (soma > 0) {
                              setCmpValor(String(Math.round(soma * 100) / 100));
                            }
                            return next;
                          });
                        };

                        return (
                          <div
                            key={item.id}
                            className="space-y-1.5 rounded-xl border border-black/[0.05] bg-white p-2 dark:border-white/[0.06] dark:bg-[#121215]"
                          >
                            <div className="flex items-center gap-1.5">
                              <input
                                type="text"
                                value={item.quantidade || ""}
                                onChange={(e) =>
                                  atualizarLinha({ quantidade: e.target.value })
                                }
                                placeholder="Qtd"
                                className="w-14 rounded-lg border border-black/[0.06] bg-zinc-50 px-2 py-1 text-xs font-semibold text-sky-700 focus:outline-none dark:border-white/[0.08] dark:bg-zinc-900 dark:text-sky-300"
                              />
                              <input
                                type="text"
                                value={item.descricao}
                                onChange={(e) =>
                                  atualizarLinha({ descricao: e.target.value })
                                }
                                placeholder="Descrição da peça"
                                className="flex-1 rounded-lg border border-black/[0.06] bg-zinc-50 px-2 py-1 text-xs text-zinc-900 focus:outline-none dark:border-white/[0.08] dark:bg-zinc-900 dark:text-zinc-100"
                              />
                              <button
                                type="button"
                                onClick={() =>
                                  setCmpChecklist((prev) =>
                                    prev.filter((_, i) => i !== idx)
                                  )
                                }
                                className="rounded-lg p-1 text-zinc-400 hover:text-rose-500"
                              >
                                <X className="h-3.5 w-3.5" />
                              </button>
                            </div>

                            <div className="flex items-center justify-between gap-2 pl-0.5 text-[11px]">
                              <div className="flex items-center gap-1.5">
                                <span className="text-zinc-400">Unit. R$</span>
                                <input
                                  type="number"
                                  step="0.01"
                                  min="0"
                                  value={item.valor_unitario ?? ""}
                                  onChange={(e) =>
                                    atualizarLinha({
                                      valor_unitario:
                                        parseFloat(e.target.value) || 0,
                                    })
                                  }
                                  placeholder="0,00"
                                  className="w-20 rounded-lg border border-black/[0.06] bg-zinc-50 px-2 py-1 tabular-nums text-xs font-medium text-zinc-900 focus:outline-none dark:border-white/[0.08] dark:bg-zinc-900 dark:text-zinc-100"
                                />
                              </div>

                              <span className="tabular-nums font-semibold text-zinc-800 dark:text-zinc-200">
                                Total: {formatBRL(subtotal)}
                              </span>
                            </div>
                          </div>
                        );
                      })}

                      <div className="flex items-center gap-1.5 pt-1">
                        <input
                          type="text"
                          value={novoItemChecklist}
                          onChange={(e) => setNovoItemChecklist(e.target.value)}
                          placeholder="+ Adicionar outro item na lista..."
                          className="flex-1 rounded-xl border border-dashed border-zinc-300 bg-transparent px-2.5 py-1.5 text-xs text-zinc-800 focus:outline-none dark:border-zinc-700 dark:text-zinc-200"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            if (!novoItemChecklist.trim()) return;
                            setCmpChecklist((prev) => [
                              ...prev,
                              {
                                id: `chk-add-${Date.now()}`,
                                quantidade: "1x",
                                descricao: novoItemChecklist.trim(),
                                valor_unitario: null,
                                valor_total: null,
                                conferido: false,
                              },
                            ]);
                            setNovoItemChecklist("");
                          }}
                          className="rounded-xl bg-zinc-950 px-2.5 py-1.5 text-[11px] font-semibold text-white dark:bg-white dark:text-zinc-950"
                        >
                          Add
                        </button>
                      </div>

                      <div className="flex items-center justify-between border-t border-black/[0.06] pt-2 text-xs dark:border-white/[0.08]">
                        <span className="font-semibold text-zinc-500">
                          Total da Nota (soma dos itens)
                        </span>
                        <span className="tabular-nums font-bold text-zinc-950 dark:text-white">
                          {formatBRL(
                            cmpChecklist.reduce(
                              (acc, it) => acc + (it.valor_total || 0),
                              0
                            ) ||
                              parseFloat(cmpValor.replace(",", ".")) ||
                              0
                          )}
                        </span>
                      </div>
                    </div>
                  ) : (
                    <textarea
                      rows={2}
                      required
                      value={cmpItens}
                      onChange={(e) => setCmpItens(e.target.value)}
                      placeholder="Separe os itens por linha ou '+' (ex: 5x Tela iPhone 14 Pro + 3x Bateria 13)"
                      className="w-full resize-none rounded-2xl border border-black/[0.08] bg-zinc-50 px-3.5 py-2.5 text-base text-zinc-900 focus:outline-none dark:border-white/[0.08] dark:bg-zinc-900 dark:text-zinc-100 sm:text-sm"
                    />
                  )}
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-[11px] font-medium text-zinc-500">
                      Valor Total (R$)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      required
                      value={cmpValor}
                      onChange={(e) => setCmpValor(e.target.value)}
                      placeholder="0,00"
                      className="w-full rounded-2xl border border-black/[0.08] bg-zinc-50 px-3.5 py-2.5 tabular-nums text-base font-semibold text-zinc-900 focus:outline-none dark:border-white/[0.08] dark:bg-zinc-900 dark:text-zinc-100 sm:text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-medium text-zinc-500">
                      Data da Compra
                    </label>
                    <input
                      type="date"
                      value={cmpData}
                      onChange={(e) => setCmpData(e.target.value)}
                      className="w-full rounded-2xl border border-black/[0.08] bg-zinc-50 px-3.5 py-2.5 text-sm text-zinc-900 focus:outline-none dark:border-white/[0.08] dark:bg-zinc-900 dark:text-zinc-100"
                    />
                  </div>
                </div>

                {/* Upload / Preview do Comprovante */}
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-zinc-500">
                    Foto do Comprovante / Pedido (opcional)
                  </label>
                  <label className="flex cursor-pointer items-center justify-center gap-2 rounded-2xl border border-dashed border-zinc-300 bg-zinc-50 px-4 py-3 text-xs font-medium text-zinc-600 transition hover:border-sky-500 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300">
                    <Camera className="h-4 w-4 text-sky-500" />
                    <span>
                      {cmpArquivo
                        ? "Trocar foto do comprovante"
                        : "Anexar foto do comprovante / nota"}
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => {
                        const f = e.target.files?.[0] || null;
                        setCmpArquivo(f);
                        setCmpPreview(f ? URL.createObjectURL(f) : null);
                      }}
                      className="hidden"
                    />
                  </label>
                  {cmpPreview && (
                    <img
                      src={cmpPreview}
                      alt="Prévia do comprovante"
                      className="mt-2 max-h-36 w-full rounded-2xl object-cover"
                    />
                  )}
                </div>

                <label className="flex cursor-pointer items-center justify-between rounded-2xl border border-black/[0.06] bg-zinc-50 px-3.5 py-2.5 text-xs text-zinc-700 dark:border-white/[0.08] dark:bg-zinc-900 dark:text-zinc-300">
                  <span className="font-medium">
                    Lançar automaticamente no Fluxo de Caixa
                  </span>
                  <input
                    type="checkbox"
                    checked={cmpLancarCaixa}
                    onChange={(e) => setCmpLancarCaixa(e.target.checked)}
                    className="h-4 w-4 accent-sky-600"
                  />
                </label>

                <button
                  type="submit"
                  disabled={salvandoCompra}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-zinc-950 py-3 text-sm font-semibold text-white transition active:scale-[0.98] disabled:opacity-50 hover:bg-zinc-800 dark:bg-white dark:text-zinc-950"
                >
                  {salvandoCompra && (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  )}
                  Salvar compra e aguardar chegada
                </button>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Lightbox da Foto do Comprovante */}
      <AnimatePresence>
        {fotoAmpliada && (
          <div
            onClick={() => setFotoAmpliada(null)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs"
          >
            <button
              type="button"
              onClick={() => setFotoAmpliada(null)}
              className="fixed right-4 top-4 rounded-full bg-white/15 p-2 text-white hover:bg-white/25"
            >
              <X className="h-5 w-5" />
            </button>
            <img
              src={fotoAmpliada}
              alt="Comprovante da compra"
              className="max-h-[85vh] max-w-full rounded-2xl object-contain shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            />
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
