"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowLeftRight,
  BookOpen,
  Briefcase,
  Camera,
  CheckCircle2,
  CheckSquare,
  Cloud,
  Layers,
  LayoutDashboard,
  Menu,
  Moon,
  Newspaper,
  Package,
  Receipt,
  RotateCcw,
  SlidersHorizontal,
  Sun,
  User,
  X,
} from "lucide-react";
import type {
  AbaAtiva,
  EscopoVida,
  FiltroEscopo,
  ItemExtraidoVoz,
  RespostaConsultaCaixa,
  RespostaProcessarVoz,
} from "@/types/finance";
import type {
  CotacaoItem,
  CotacoesTempoRealResponse,
  RadarExecutivoData,
} from "@/types/radar";
import { cn, getTodayISO } from "@/lib/format";
import { compressImageForVision } from "@/lib/image-compress";
import { isConsultaFinanceira } from "@/lib/voice-fallback";
import { useFinanceStore } from "@/hooks/useFinanceStore";
import { DashboardView } from "@/components/DashboardView";
import { FluxoCaixaView } from "@/components/FluxoCaixaView";
import { ContasPagarView } from "@/components/ContasPagarView";
import { DemandasView } from "@/components/DemandasView";
import { NegociosComprasView } from "@/components/NegociosComprasView";
import { VoiceRecorderDock } from "@/components/VoiceRecorderDock";
import { VoiceConfirmDrawer } from "@/components/VoiceConfirmDrawer";
import { ConsultaCaixaCard } from "@/components/ConsultaCaixaCard";
import { ManualEntryModal } from "@/components/ManualEntryModal";
import { AuthModal } from "@/components/AuthModal";
import { LandingAuthScreen } from "@/components/LandingAuthScreen";
import { ManualModal } from "@/components/ManualModal";
import { RadarExecutivoModal } from "@/components/RadarExecutivoModal";

export function VoxCFOApp() {
  const store = useFinanceStore();

  const [abaAtiva, setAbaAtiva] = useState<AbaAtiva>("dashboard");
  const [escopoAtivo, setEscopoAtivo] = useState<FiltroEscopo>("empresa");
  const [darkMode, setDarkMode] = useState(false);
  const [processandoVoz, setProcessandoVoz] = useState(false);
  const [modoDemoAtivo, setModoDemoAtivo] = useState(false);

  // Estado do Drawer de Confirmação Rápida
  const [drawerAberto, setDrawerAberto] = useState(false);
  const [transcricaoAtual, setTranscricaoAtual] = useState("");
  const [avisoVoz, setAvisoVoz] = useState<string | undefined>(undefined);
  const [itensExtraidos, setItensExtraidos] = useState<ItemExtraidoVoz[]>([]);
  const [statusProcessandoTexto, setStatusProcessandoTexto] = useState<string | null>(null);

  // Estado da Consulta ao Caixa ("Pergunte ao Caixa")
  const [consultaAtiva, setConsultaAtiva] =
    useState<RespostaConsultaCaixa | null>(null);

  // Modais auxiliares
  const [manualAberto, setManualAberto] = useState(false);
  const [configAberto, setConfigAberto] = useState(false);
  const [authAberto, setAuthAberto] = useState(false);
  const [guiaAberto, setGuiaAberto] = useState(false);
  const [menuMobileAberto, setMenuMobileAberto] = useState(false);
  const [radarAberto, setRadarAberto] = useState(false);
  const [radarDados, setRadarDados] = useState<RadarExecutivoData | null>(null);
  const [cotacoesAoVivo, setCotacoesAoVivo] =
    useState<CotacoesTempoRealResponse | null>(null);
  const [radarCarregando, setRadarCarregando] = useState(false);
  const [nomeEmpresaInput, setNomeEmpresaInput] = useState("");
  const [saldoInicialInput, setSaldoInicialInput] = useState("");
  const [saldoPessoalInput, setSaldoPessoalInput] = useState("");

  // Toast estilo pill Apple
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const saved = localStorage.getItem("voxcfo_theme");
    const prefersDark =
      saved === "dark" ||
      (!saved && window.matchMedia("(prefers-color-scheme: dark)").matches);
    setDarkMode(prefersDark);
    document.documentElement.classList.toggle("dark", prefersDark);
  }, []);

  async function carregarCotacoesAoVivo() {
    try {
      // Busca direto do navegador na AwesomeAPI (CORS liberado, sem bloqueio de datacenter, tempo real de verdade)
      // e em paralelo consulta /api/cotacoes para trazer a Selic do Banco Central + fallback.
      const [awesomeRes, serverRes] = await Promise.allSettled([
        fetch(
          "https://economia.awesomeapi.com.br/json/last/USD-BRL,EUR-BRL,BTC-BRL",
          { cache: "no-store" }
        ).then((r) => (r.ok ? r.json() : null)),
        fetch("/api/cotacoes", { cache: "no-store" }).then((r) =>
          r.ok ? r.json() : null
        ),
      ]);

      const awesome =
        awesomeRes.status === "fulfilled"
          ? (awesomeRes.value as Record<
              string,
              {
                bid?: string;
                high?: string;
                low?: string;
                pctChange?: string;
                timestamp?: string;
              }
            > | null)
          : null;

      const server =
        serverRes.status === "fulfilled"
          ? (serverRes.value as CotacoesTempoRealResponse | null)
          : null;

      if (awesome?.USDBRL?.bid) {
        const val = Number(awesome.USDBRL.bid);
        const high = Number(awesome.USDBRL.high ?? val);
        const low = Number(awesome.USDBRL.low ?? val);
        const pct = Number(awesome.USDBRL.pctChange ?? 0);
        const tsDate = awesome.USDBRL.timestamp
          ? new Date(Number(awesome.USDBRL.timestamp) * 1000)
          : new Date();
        const hora = new Intl.DateTimeFormat("pt-BR", {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
        }).format(tsDate);

        const cotacoes: CotacaoItem[] = [
          {
            simbolo: "USD",
            nome: "Dólar",
            valor: `R$ ${val.toFixed(2).replace(".", ",")}`,
            variacaoPct: pct,
          },
        ];

        if (awesome.EURBRL?.bid) {
          cotacoes.push({
            simbolo: "EUR",
            nome: "Euro",
            valor: `R$ ${Number(awesome.EURBRL.bid).toFixed(2).replace(".", ",")}`,
            variacaoPct: Number(awesome.EURBRL.pctChange ?? 0),
          });
        }

        if (awesome.BTCBRL?.bid) {
          cotacoes.push({
            simbolo: "BTC",
            nome: "Bitcoin",
            valor: `R$ ${Math.round(Number(awesome.BTCBRL.bid) / 1000)}k`,
            variacaoPct: Number(awesome.BTCBRL.pctChange ?? 0),
          });
        }

        const selicServer = server?.cotacoes?.find((c) => c.simbolo === "SELIC");
        if (selicServer) {
          cotacoes.push(selicServer);
        }

        setCotacoesAoVivo({
          dolar: {
            valor: val,
            valorFormatado: `R$ ${val.toFixed(2).replace(".", ",")}`,
            variacaoPct: pct,
            maxima: `R$ ${high.toFixed(2).replace(".", ",")}`,
            minima: `R$ ${low.toFixed(2).replace(".", ",")}`,
            atualizadoHora: hora,
          },
          cotacoes,
          atualizadoEm: new Date().toISOString(),
        });
        return;
      }

      if (server) {
        setCotacoesAoVivo(server);
      }
    } catch {
      // ignora em background
    }
  }

  async function carregarRadar() {
    setRadarCarregando(true);
    try {
      await Promise.all([
        carregarCotacoesAoVivo(),
        fetch("/api/radar-executivo")
          .then((r) => (r.ok ? r.json() : null))
          .then((data: RadarExecutivoData | null) => {
            if (data) setRadarDados(data);
          }),
      ]);
    } catch {
      // ignora silenciosamente em background
    } finally {
      setRadarCarregando(false);
    }
  }

  useEffect(() => {
    if (!store.modoNuvem && !modoDemoAtivo) return;

    carregarRadar();

    // Atualiza o Dólar e cotações em tempo real a cada 30 segundos enquanto a tela está visível
    const interval = setInterval(() => {
      if (
        typeof document !== "undefined" &&
        document.visibilityState === "visible"
      ) {
        carregarCotacoesAoVivo();
      }
    }, 30_000);

    const onVisible = () => {
      if (document.visibilityState === "visible") {
        carregarCotacoesAoVivo();
      }
    };
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [store.modoNuvem, modoDemoAtivo]);

  function toggleTheme() {
    setDarkMode((prev) => {
      const next = !prev;
      document.documentElement.classList.toggle("dark", next);
      localStorage.setItem("voxcfo_theme", next ? "dark" : "light");
      return next;
    });
  }

  function showToast(msg: string) {
    setToastMsg(msg);
    setTimeout(() => {
      setToastMsg((curr) => (curr === msg ? null : curr));
    }, 3200);
  }

  const escopoParaCriacao: EscopoVida =
    escopoAtivo === "pessoal" ? "pessoal" : "empresa";

  const transacoesFiltradas = useMemo(() => {
    if (escopoAtivo === "geral") return store.transacoes;
    return store.transacoes.filter(
      (t) => (t.escopo || "empresa") === escopoAtivo
    );
  }, [store.transacoes, escopoAtivo]);

  const demandasFiltradas = useMemo(() => {
    if (escopoAtivo === "geral") return store.demandas;
    return store.demandas.filter(
      (d) => (d.escopo || "empresa") === escopoAtivo
    );
  }, [store.demandas, escopoAtivo]);

  const notasFiltradas = useMemo(() => {
    if (escopoAtivo === "geral") return store.notas;
    return store.notas.filter((n) => (n.escopo || "empresa") === escopoAtivo);
  }, [store.notas, escopoAtivo]);

  const saldoInicialAtivo = useMemo(() => {
    const emp = store.profile.saldo_inicial || 0;
    const pes = store.profile.saldo_inicial_pessoal || 0;
    if (escopoAtivo === "empresa") return emp;
    if (escopoAtivo === "pessoal") return pes;
    return emp + pes;
  }, [store.profile.saldo_inicial, store.profile.saldo_inicial_pessoal, escopoAtivo]);

  async function executarConsultaCaixa(pergunta: string) {
    setProcessandoVoz(true);
    try {
      const res = await fetch("/api/consultar-caixa", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          pergunta,
          dataAtual: getTodayISO(),
          saldoInicial: saldoInicialAtivo,
          transacoes: transacoesFiltradas,
          demandas: demandasFiltradas,
        }),
      });
      const data = (await res.json()) as RespostaConsultaCaixa & {
        error?: string;
      };
      if (!res.ok || data.error) {
        showToast(data.error || "Não foi possível consultar o caixa.");
        return;
      }
      setConsultaAtiva(data);
      setAbaAtiva("dashboard");
    } catch {
      showToast("Falha de conexão ao consultar o caixa.");
    } finally {
      setProcessandoVoz(false);
    }
  }

  async function processarRespostaVoz(data: RespostaProcessarVoz) {
    if (data.modo === "consulta") {
      await executarConsultaCaixa(data.transcricao);
      return;
    }

    if (!data.itens || data.itens.length === 0) {
      showToast("Não identifiquei lançamentos nessa frase. Tente novamente.");
      return;
    }

    setTranscricaoAtual(data.transcricao);
    setAvisoVoz(data.aviso);
    setItensExtraidos(data.itens);
    setDrawerAberto(true);
  }

  async function handleEnviarTextoVoz(texto: string) {
    const hoje = getTodayISO();

    // Se for pergunta ao caixa, vai direto sem passar por /api/processar-voz
    if (isConsultaFinanceira(texto)) {
      setStatusProcessandoTexto("Consultando seu caixa...");
      try {
        await executarConsultaCaixa(texto);
      } finally {
        setStatusProcessandoTexto(null);
      }
      return;
    }

    setProcessandoVoz(true);
    setStatusProcessandoTexto(`Entendendo: "${texto}"`);
    try {
      const res = await fetch("/api/processar-voz", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          texto,
          dataAtual: hoje,
          escopoAtual: escopoParaCriacao,
        }),
      });
      const data = (await res.json()) as RespostaProcessarVoz & {
        error?: string;
      };
      if (!res.ok || data.error) {
        showToast(data.error || "Erro ao interpretar comando.");
        return;
      }

      await processarRespostaVoz(data);
    } catch {
      showToast("Falha de conexão ao processar voz.");
    } finally {
      setProcessandoVoz(false);
      setStatusProcessandoTexto(null);
    }
  }

  async function handleEnviarAudioVoz(blob: Blob) {
    setProcessandoVoz(true);
    try {
      const formData = new FormData();
      formData.append("audio", blob, "comando.webm");
      formData.append("dataAtual", getTodayISO());
      formData.append("escopoAtual", escopoParaCriacao);

      const res = await fetch("/api/processar-voz", {
        method: "POST",
        body: formData,
      });
      const data = (await res.json()) as RespostaProcessarVoz & {
        error?: string;
      };
      if (!res.ok || data.error) {
        showToast(data.error || "Erro ao transcrever áudio.");
        return;
      }
      await processarRespostaVoz(data);
    } catch {
      showToast("Falha de conexão ao enviar áudio.");
    } finally {
      setProcessandoVoz(false);
    }
  }

  async function handleLerDocumentoFoto(
    e: React.ChangeEvent<HTMLInputElement>
  ) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setProcessandoVoz(true);
    setStatusProcessandoTexto("Lendo boleto / nota fiscal com IA...");
    try {
      const comprimida = await compressImageForVision(file);
      const formData = new FormData();
      formData.append("documento", comprimida, "documento.jpg");
      formData.append("dataAtual", getTodayISO());
      formData.append("escopoAtual", escopoParaCriacao);

      const res = await fetch("/api/ler-documento", {
        method: "POST",
        body: formData,
      });
      const data = (await res.json()) as RespostaProcessarVoz & {
        error?: string;
      };
      if (!res.ok || data.error) {
        showToast(data.error || "Não foi possível ler o documento.");
        return;
      }
      await processarRespostaVoz(data);
    } catch {
      showToast("Falha de conexão ao ler o documento.");
    } finally {
      setProcessandoVoz(false);
      setStatusProcessandoTexto(null);
    }
  }

  async function handleConfirmarItensVoz(itens: ItemExtraidoVoz[]) {
    await store.salvarItensVoz(itens);
    setDrawerAberto(false);
    setItensExtraidos([]);
    if (typeof navigator !== "undefined" && "vibrate" in navigator) {
      navigator.vibrate([12, 40, 12]);
    }
    showToast(
      itens.length === 1
        ? "1 registro salvo com sucesso."
        : `${itens.length} registros salvos com sucesso.`
    );
  }

  function handleDarBaixa(id: string) {
    store.darBaixaTransacao(id);
    if (typeof navigator !== "undefined" && "vibrate" in navigator) {
      navigator.vibrate(15);
    }
    showToast("Baixa confirmada! Caixa atualizado.");
  }

  function abrirConfig() {
    setNomeEmpresaInput(store.profile.nome_empresa);
    setSaldoInicialInput(String(store.profile.saldo_inicial));
    setSaldoPessoalInput(String(store.profile.saldo_inicial_pessoal ?? 0));
    setConfigAberto(true);
  }

  function salvarConfig(e: React.FormEvent) {
    e.preventDefault();
    const saldo = parseFloat(saldoInicialInput.replace(",", ".")) || 0;
    const saldoPessoal = parseFloat(saldoPessoalInput.replace(",", ".")) || 0;
    store.atualizarEmpresa(
      nomeEmpresaInput.trim() || "Minha Empresa",
      saldo,
      saldoPessoal
    );
    setConfigAberto(false);
    showToast("Configurações atualizadas.");
  }

  const pendenciasAbertas = demandasFiltradas.filter((d) => !d.concluida).length;
  const comprasAguardandoCount = store.compras.filter(
    (c) => c.status_entrega === "aguardando"
  ).length;

  // Enquanto verifica a sessão inicial do Supabase, exibe um splash minimalista
  if (store.loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f5f5f7] dark:bg-[#09090b]">
        <div className="flex flex-col items-center gap-3">
          <img
            src="/apple-touch-icon.png"
            alt="GestorVoz"
            className="h-14 w-14 animate-pulse rounded-2xl object-cover shadow-lg ring-1 ring-black/10 dark:ring-white/15"
          />
          <span className="text-xs font-medium tracking-tight text-zinc-400">
            GestorVoz
          </span>
        </div>
      </div>
    );
  }

  // Tela inicial voltada ao login + loja de planos quando o usuário não está autenticado
  if (!store.modoNuvem && !modoDemoAtivo) {
    return (
      <LandingAuthScreen
        darkMode={darkMode}
        onToggleTheme={toggleTheme}
        onAuthSuccess={(msg) => {
          store.recarregarNuvem();
          showToast(msg);
        }}
        onEntrarDemo={() => {
          setModoDemoAtivo(true);
          showToast("Modo demonstração ativado.");
        }}
      />
    );
  }

  return (
    <div className="min-h-screen pb-32 lg:flex lg:pb-12">
      {/* Toast flutuante */}
      <AnimatePresence>
        {toastMsg && (
          <motion.div
            initial={{ opacity: 0, y: -24, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -20, scale: 0.96 }}
            className="fixed inset-x-0 top-4 z-50 mx-auto flex w-fit max-w-[92vw] items-center gap-2 rounded-full bg-zinc-950 px-4 py-2.5 text-xs font-medium text-white shadow-xl dark:bg-white dark:text-zinc-950"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0 text-sky-400 dark:text-sky-600" />
            <span>{toastMsg}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Input global da câmera (usado no mobile e desktop) */}
      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={handleLerDocumentoFoto}
        className="hidden"
      />

      {/* Sidebar Fixa Desktop (estilo macOS / Apple Executive) */}
      <aside className="hidden lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-64 lg:shrink-0 lg:flex-col lg:justify-between lg:border-r lg:border-black/[0.06] lg:bg-white/80 lg:px-4 lg:py-5 lg:backdrop-blur-xl dark:lg:border-white/[0.07] dark:lg:bg-[#0d0d10]/90">
        <div className="space-y-6">
          {/* Marca */}
          <div className="flex items-center gap-3 px-1">
            <img
              src="/apple-touch-icon.png"
              alt="GestorVoz"
              className="h-10 w-10 shrink-0 rounded-2xl object-cover shadow-sm ring-1 ring-black/10 dark:ring-white/15"
            />
            <div className="min-w-0">
              <h1 className="text-sm font-bold tracking-tight text-zinc-950 dark:text-white">
                GestorVoz
              </h1>
              <p className="truncate text-[11px] text-zinc-500 dark:text-zinc-400">
                {store.profile.nome_empresa}
              </p>
            </div>
          </div>

          {/* Seletor de Contexto na Sidebar */}
          <div className="grid grid-cols-3 gap-1 rounded-2xl bg-zinc-100/90 p-1 dark:bg-zinc-900">
            {(
              [
                { key: "empresa", label: "Empresa" },
                { key: "pessoal", label: "Pessoal" },
                { key: "geral", label: "Geral" },
              ] as const
            ).map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => setEscopoAtivo(item.key)}
                className={cn(
                  "rounded-xl py-1.5 text-[11px] font-semibold transition",
                  escopoAtivo === item.key
                    ? "bg-white text-zinc-950 shadow-xs dark:bg-zinc-800 dark:text-white"
                    : "text-zinc-500 hover:text-zinc-900 dark:text-zinc-400"
                )}
              >
                {item.label}
              </button>
            ))}
          </div>

          {/* Navegação Principal */}
          <nav className="space-y-1">
            <p className="px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
              Gestão
            </p>
            {(
              [
                {
                  id: "dashboard",
                  label: "Início",
                  icon: <LayoutDashboard className="h-4 w-4" />,
                },
                {
                  id: "fluxo",
                  label: "Fluxo de Caixa",
                  icon: <ArrowLeftRight className="h-4 w-4" />,
                },
                {
                  id: "contas",
                  label: "Contas & Custos",
                  icon: <Receipt className="h-4 w-4" />,
                },
                {
                  id: "compras",
                  label: "Negócios & Peças",
                  icon: <Package className="h-4 w-4" />,
                  badge: comprasAguardandoCount,
                },
                {
                  id: "demandas",
                  label: "Demandas & Notas",
                  icon: <CheckSquare className="h-4 w-4" />,
                  badge: pendenciasAbertas,
                },
              ] as const
            ).map((nav) => {
              const ativo = abaAtiva === nav.id;
              return (
                <button
                  key={nav.id}
                  type="button"
                  onClick={() => setAbaAtiva(nav.id)}
                  className={cn(
                    "flex w-full items-center justify-between rounded-2xl px-3 py-2.5 text-xs font-semibold transition",
                    ativo
                      ? "bg-sky-500/12 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300"
                      : "text-zinc-600 hover:bg-zinc-100/80 hover:text-zinc-950 dark:text-zinc-400 dark:hover:bg-white/[0.04] dark:hover:text-zinc-100"
                  )}
                >
                  <span className="flex items-center gap-2.5">
                    {nav.icon}
                    {nav.label}
                  </span>
                  {"badge" in nav && nav.badge > 0 && (
                    <span className="rounded-full bg-sky-500/15 px-2 py-0.5 text-[10px] font-bold text-sky-700 dark:text-sky-300">
                      {nav.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Ferramentas Rápidas */}
          <div className="space-y-1">
            <p className="px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
              Ferramentas
            </p>
            <button
              type="button"
              onClick={() => {
                setRadarAberto(true);
                if (!radarDados) carregarRadar();
              }}
              className="flex w-full items-center gap-2.5 rounded-2xl px-3 py-2 text-xs font-medium text-zinc-600 transition hover:bg-zinc-100/80 hover:text-zinc-950 dark:text-zinc-400 dark:hover:bg-white/[0.04] dark:hover:text-zinc-100"
            >
              <Newspaper className="h-4 w-4 text-sky-500" />
              Radar Executivo
            </button>
            <button
              type="button"
              onClick={() => cameraInputRef.current?.click()}
              className="flex w-full items-center gap-2.5 rounded-2xl px-3 py-2 text-xs font-medium text-zinc-600 transition hover:bg-zinc-100/80 hover:text-zinc-950 dark:text-zinc-400 dark:hover:bg-white/[0.04] dark:hover:text-zinc-100"
            >
              <Camera className="h-4 w-4 text-sky-500" />
              Ler Boleto / NF
            </button>
            <button
              type="button"
              onClick={() => setGuiaAberto(true)}
              className="flex w-full items-center gap-2.5 rounded-2xl px-3 py-2 text-xs font-medium text-zinc-600 transition hover:bg-zinc-100/80 hover:text-zinc-950 dark:text-zinc-400 dark:hover:bg-white/[0.04] dark:hover:text-zinc-100"
            >
              <BookOpen className="h-4 w-4 text-zinc-400" />
              Manual Rápido
            </button>
          </div>
        </div>

        {/* Rodapé da Sidebar */}
        <div className="space-y-2 border-t border-black/[0.06] pt-4 dark:border-white/[0.07]">
          <button
            type="button"
            onClick={() => {
              if (store.modoNuvem) setAuthAberto(true);
              else setModoDemoAtivo(false);
            }}
            className="flex w-full items-center justify-between rounded-2xl border border-black/[0.06] bg-zinc-50 px-3 py-2 text-xs font-medium text-zinc-700 transition hover:bg-zinc-100 dark:border-white/[0.07] dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
          >
            <span className="flex min-w-0 items-center gap-2">
              <Cloud
                className={cn(
                  "h-3.5 w-3.5 shrink-0",
                  store.modoNuvem ? "text-emerald-500" : "text-sky-500"
                )}
              />
              <span className="truncate">
                {store.modoNuvem ? store.userEmail || "Conectado" : "Fazer login"}
              </span>
            </span>
          </button>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={abrirConfig}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-black/[0.06] bg-white py-2 text-xs font-medium text-zinc-600 transition hover:bg-zinc-100 dark:border-white/[0.08] dark:bg-[#121215] dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              Ajustes
            </button>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Alternar tema"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-black/[0.06] bg-white text-zinc-600 transition hover:bg-zinc-100 dark:border-white/[0.08] dark:bg-[#121215] dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              {darkMode ? (
                <Sun className="h-3.5 w-3.5" />
              ) : (
                <Moon className="h-3.5 w-3.5" />
              )}
            </button>
          </div>
        </div>
      </aside>

      {/* Coluna de Conteúdo Principal (Widescreen no Desktop, Mobile-First no Celular) */}
      <div className="flex-1 min-w-0">
        {/* Header Mobile Minimalista estilo iOS (apenas Logo+Nome à esquerda e 2 botões à direita) */}
        <header className="sticky top-0 z-20 border-b border-black/[0.05] bg-[#f5f5f7]/85 backdrop-blur-xl dark:border-white/[0.06] dark:bg-[#09090b]/85 lg:hidden">
          <div className="mx-auto flex max-w-2xl items-center justify-between gap-3 px-4 py-3">
            <div className="flex min-w-0 items-center gap-2.5">
              <img
                src="/apple-touch-icon.png"
                alt="GestorVoz"
                className="h-9 w-9 shrink-0 rounded-xl object-cover shadow-xs ring-1 ring-black/10 dark:ring-white/15"
              />
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <h1 className="text-sm font-bold tracking-tight text-zinc-950 dark:text-white">
                    GestorVoz
                  </h1>
                  <span
                    className={cn(
                      "h-1.5 w-1.5 shrink-0 rounded-full",
                      store.modoNuvem ? "bg-emerald-500" : "bg-sky-500"
                    )}
                    title={store.modoNuvem ? "Conectado à nuvem" : "Modo demonstração"}
                  />
                </div>
                <p className="truncate text-[11px] text-zinc-500 dark:text-zinc-400">
                  {store.profile.nome_empresa}
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={() => cameraInputRef.current?.click()}
                aria-label="Ler boleto ou nota fiscal pela câmera"
                className="touch-manipulation flex h-9 w-9 items-center justify-center rounded-full border border-black/[0.06] bg-white text-zinc-700 transition active:scale-95 dark:border-white/[0.08] dark:bg-[#121215] dark:text-zinc-200"
              >
                <Camera className="h-4 w-4 text-sky-500" />
              </button>
              <button
                type="button"
                onClick={() => setMenuMobileAberto(true)}
                aria-label="Abrir menu"
                className="touch-manipulation flex h-9 w-9 items-center justify-center rounded-full border border-black/[0.06] bg-white text-zinc-700 transition active:scale-95 dark:border-white/[0.08] dark:bg-[#121215] dark:text-zinc-200"
              >
                <Menu className="h-4 w-4" />
              </button>
            </div>
          </div>
        </header>

        {/* Conteúdo principal — Widescreen (max-w-7xl) no Desktop */}
        <main className="mx-auto w-full max-w-2xl px-4 pt-4 lg:max-w-7xl lg:px-8 lg:pt-7">
          {/* Seletor 1-toque Mobile: Empresa | Pessoal | Geral (no desktop fica na Sidebar) */}
          <div className="mb-4 grid grid-cols-3 gap-1 rounded-2xl border border-black/[0.06] bg-white p-1 shadow-[0_1px_4px_rgba(15,23,42,0.03)] dark:border-white/[0.08] dark:bg-[#121215] lg:hidden">
            {(
              [
                {
                  key: "empresa",
                  label: "Empresa",
                  icon: <Briefcase className="h-3.5 w-3.5" />,
                },
                {
                  key: "pessoal",
                  label: "Pessoal",
                  icon: <User className="h-3.5 w-3.5" />,
                },
                {
                  key: "geral",
                  label: "Geral",
                  icon: <Layers className="h-3.5 w-3.5" />,
                },
              ] as const
            ).map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => setEscopoAtivo(item.key)}
                className={cn(
                  "touch-manipulation inline-flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-semibold transition",
                  escopoAtivo === item.key
                    ? "bg-zinc-950 text-white shadow-xs dark:bg-white dark:text-zinc-950"
                    : "text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
                )}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            ))}
          </div>

        <ConsultaCaixaCard
          consulta={consultaAtiva}
          onFechar={() => setConsultaAtiva(null)}
        />

        {store.loading ? (
          <div className="space-y-4">
            <div className="h-36 animate-pulse rounded-3xl bg-white dark:bg-[#121215]" />
            <div className="h-48 animate-pulse rounded-3xl bg-white dark:bg-[#121215]" />
          </div>
        ) : (
          <AnimatePresence mode="wait">
            <motion.div
              key={`${abaAtiva}-${escopoAtivo}`}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.16 }}
            >
              {abaAtiva === "dashboard" && (
                <DashboardView
                  profile={store.profile}
                  escopoAtivo={escopoAtivo}
                  saldoInicialAtivo={saldoInicialAtivo}
                  transacoes={transacoesFiltradas}
                  demandas={demandasFiltradas}
                  cotacoesAoVivo={cotacoesAoVivo}
                  onDarBaixa={handleDarBaixa}
                  onPerguntaRapida={executarConsultaCaixa}
                  onAbrirManual={() => setManualAberto(true)}
                  onAbrirRadar={() => {
                    setRadarAberto(true);
                    if (!radarDados) carregarRadar();
                  }}
                />
              )}

              {abaAtiva === "fluxo" && (
                <FluxoCaixaView
                  transacoes={transacoesFiltradas}
                  onAbrirManual={() => setManualAberto(true)}
                  onDarBaixa={handleDarBaixa}
                  onExcluir={(id) => {
                    store.excluirTransacao(id);
                    showToast("Lançamento removido.");
                  }}
                />
              )}

              {abaAtiva === "contas" && (
                <ContasPagarView
                  transacoes={transacoesFiltradas}
                  onDarBaixa={handleDarBaixa}
                  onExcluir={(id) => {
                    store.excluirTransacao(id);
                    showToast("Despesa removida.");
                  }}
                  onAbrirManual={() => setManualAberto(true)}
                  onAbrirCamera={() => cameraInputRef.current?.click()}
                  onGerarRecorrentes={async () => {
                    const qtd = await store.gerarRecorrentesProximoMes(
                      transacoesFiltradas
                    );
                    showToast(
                      qtd > 0
                        ? `${qtd} conta(s) recorrente(s) projetada(s) para o próximo mês.`
                        : "As contas recorrentes do próximo mês já estão projetadas."
                    );
                  }}
                />
              )}

              {abaAtiva === "compras" && (
                <NegociosComprasView
                  negocios={store.negocios}
                  compras={store.compras}
                  onAdicionarNegocio={async (input) => {
                    await store.adicionarNegocio(input);
                    showToast(`Negócio "${input.nome}" cadastrado.`);
                  }}
                  onExcluirNegocio={(id) => {
                    store.excluirNegocio(id);
                    showToast("Negócio removido.");
                  }}
                  onAdicionarCompra={async (input) => {
                    await store.adicionarCompra(input);
                    showToast(
                      input.lancarNoFinanceiro
                        ? "Compra salva, lançada no caixa e aguardando chegada."
                        : "Compra registrada e aguardando chegada."
                    );
                  }}
                  onConferirCompra={(id, status, obs) => {
                    store.conferirCompra(id, status, obs);
                    showToast(
                      status === "conferido"
                        ? "Chegada conferida com sucesso!"
                        : status === "divergencia"
                          ? "Divergência registrada para cobrar o fornecedor."
                          : "Pedido reaberto como aguardando."
                    );
                  }}
                  onAlternarItemChecklist={store.alternarItemChecklistCompra}
                  onExcluirCompra={(id) => {
                    store.excluirCompra(id);
                    showToast("Compra removida.");
                  }}
                />
              )}

              {abaAtiva === "demandas" && (
                <DemandasView
                  demandas={demandasFiltradas}
                  notas={notasFiltradas}
                  onAdicionar={(input) => {
                    store.adicionarDemanda({
                      ...input,
                      escopo: escopoParaCriacao,
                    });
                    showToast("Demanda adicionada.");
                  }}
                  onAlternar={store.alternarDemanda}
                  onExcluir={(id) => {
                    store.excluirDemanda(id);
                    showToast("Demanda removida.");
                  }}
                  onAdicionarNota={(input) => {
                    store.adicionarNota({
                      ...input,
                      escopo: escopoParaCriacao,
                    });
                    showToast("Nota salva no Segundo Cérebro.");
                  }}
                  onFixarNota={store.alternarFixarNota}
                  onExcluirNota={(id) => {
                    store.excluirNota(id);
                    showToast("Nota removida.");
                  }}
                />
              )}
            </motion.div>
          </AnimatePresence>
        )}
        </main>
      </div>

      {/* Dock Inferior com Botão Central de Voz */}
      <VoiceRecorderDock
        abaAtiva={abaAtiva}
        onChangeAba={setAbaAtiva}
        processando={processandoVoz}
        pendenciasCount={pendenciasAbertas}
        onEnviarTexto={handleEnviarTextoVoz}
        onEnviarAudio={handleEnviarAudioVoz}
      />

      {/* Pill discreto de processamento rápido */}
      <AnimatePresence>
        {statusProcessandoTexto && !drawerAberto && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ duration: 0.14 }}
            className="fixed inset-x-0 bottom-24 z-40 mx-auto flex w-fit max-w-[90vw] items-center gap-2 rounded-full border border-black/[0.08] bg-white/95 px-4 py-2 text-xs font-medium text-zinc-700 shadow-lg backdrop-blur-xl dark:border-white/[0.1] dark:bg-[#16161a]/95 dark:text-zinc-200"
          >
            <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" />
            <span className="truncate">{statusProcessandoTexto}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Drawer de Confirmação Rápida (Edição Inline) */}
      <VoiceConfirmDrawer
        aberto={drawerAberto}
        transcricao={transcricaoAtual}
        aviso={avisoVoz}
        itensIniciais={itensExtraidos}
        onFechar={() => setDrawerAberto(false)}
        onConfirmar={handleConfirmarItensVoz}
      />

      {/* Modal de Entrada Manual */}
      <ManualEntryModal
        aberto={manualAberto}
        escopoPadrao={escopoParaCriacao}
        onFechar={() => setManualAberto(false)}
        onSalvar={(input) => {
          store.adicionarTransacao(input);
          showToast("Lançamento manual salvo.");
        }}
      />

      {/* Modal de Autenticação Supabase */}
      <AuthModal
        aberto={authAberto}
        userEmail={store.userEmail}
        onFechar={() => setAuthAberto(false)}
        onAuthSuccess={(msg) => {
          setModoDemoAtivo(false);
          store.recarregarNuvem();
          showToast(msg);
        }}
      />

      {/* Manual de Uso integrado */}
      <ManualModal
        aberto={guiaAberto}
        onFechar={() => setGuiaAberto(false)}
        onTestarComando={(frase) => handleEnviarTextoVoz(frase)}
      />

      {/* Radar Executivo (Cotações + Notícias curadas por IA) */}
      <RadarExecutivoModal
        aberto={radarAberto}
        dados={radarDados}
        cotacoesAoVivo={cotacoesAoVivo}
        carregando={radarCarregando}
        onFechar={() => setRadarAberto(false)}
        onAtualizar={carregarRadar}
      />

      {/* Action Sheet Mobile (Menu limpo estilo iOS) */}
      <AnimatePresence>
        {menuMobileAberto && (
          <div className="fixed inset-0 z-50 flex items-end justify-center lg:hidden">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMenuMobileAberto(false)}
              className="fixed inset-0 bg-black/45 backdrop-blur-xs"
            />
            <motion.div
              initial={{ y: 40, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 40, opacity: 0 }}
              transition={{ duration: 0.16, ease: "easeOut" }}
              onClick={(e) => e.stopPropagation()}
              className="pb-safe relative z-10 w-full max-w-md rounded-t-[28px] border border-black/[0.08] bg-white p-5 shadow-2xl dark:border-white/[0.1] dark:bg-[#121215]"
            >
              <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-zinc-200 dark:bg-zinc-700" />

              <div className="mb-4 flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <img
                    src="/apple-touch-icon.png"
                    alt="GestorVoz"
                    className="h-9 w-9 rounded-xl object-cover ring-1 ring-black/10 dark:ring-white/15"
                  />
                  <div>
                    <p className="text-sm font-semibold text-zinc-950 dark:text-white">
                      {store.profile.nome_empresa}
                    </p>
                    <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                      {store.modoNuvem
                        ? store.userEmail || "Conectado à nuvem"
                        : "Modo demonstração"}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setMenuMobileAberto(false)}
                  className="rounded-full p-2 text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="space-y-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setMenuMobileAberto(false);
                    setAbaAtiva("compras");
                  }}
                  className="touch-manipulation flex w-full items-center justify-between rounded-2xl bg-sky-500/10 px-4 py-3 text-left text-xs font-semibold text-sky-800 transition active:scale-[0.99] dark:bg-sky-500/15 dark:text-sky-200"
                >
                  <span className="flex items-center gap-3">
                    <Package className="h-4 w-4 text-sky-500" />
                    Negócios, Compras &amp; Peças
                  </span>
                  {comprasAguardandoCount > 0 && (
                    <span className="rounded-full bg-sky-500 px-2 py-0.5 text-[10px] font-bold text-white">
                      {comprasAguardandoCount}
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setMenuMobileAberto(false);
                    if (store.modoNuvem) setAuthAberto(true);
                    else setModoDemoAtivo(false);
                  }}
                  className="touch-manipulation flex w-full items-center justify-between rounded-2xl bg-zinc-50 px-4 py-3 text-left text-xs font-semibold text-zinc-900 transition active:scale-[0.99] dark:bg-zinc-900 dark:text-zinc-100"
                >
                  <span className="flex items-center gap-3">
                    <Cloud
                      className={cn(
                        "h-4 w-4",
                        store.modoNuvem ? "text-emerald-500" : "text-sky-500"
                      )}
                    />
                    {store.modoNuvem ? "Minha Conta na Nuvem" : "Entrar / Criar conta"}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setMenuMobileAberto(false);
                    setRadarAberto(true);
                    if (!radarDados) carregarRadar();
                  }}
                  className="touch-manipulation flex w-full items-center gap-3 rounded-2xl bg-zinc-50 px-4 py-3 text-left text-xs font-semibold text-zinc-900 transition active:scale-[0.99] dark:bg-zinc-900 dark:text-zinc-100"
                >
                  <Newspaper className="h-4 w-4 text-sky-500" />
                  Radar Executivo (Notícias &amp; Mercado)
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setMenuMobileAberto(false);
                    setGuiaAberto(true);
                  }}
                  className="touch-manipulation flex w-full items-center gap-3 rounded-2xl bg-zinc-50 px-4 py-3 text-left text-xs font-semibold text-zinc-900 transition active:scale-[0.99] dark:bg-zinc-900 dark:text-zinc-100"
                >
                  <BookOpen className="h-4 w-4 text-zinc-500" />
                  Manual Rápido de Uso
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setMenuMobileAberto(false);
                    abrirConfig();
                  }}
                  className="touch-manipulation flex w-full items-center gap-3 rounded-2xl bg-zinc-50 px-4 py-3 text-left text-xs font-semibold text-zinc-900 transition active:scale-[0.99] dark:bg-zinc-900 dark:text-zinc-100"
                >
                  <SlidersHorizontal className="h-4 w-4 text-zinc-500" />
                  Ajustes da Empresa &amp; Saldos
                </button>

                <button
                  type="button"
                  onClick={() => {
                    toggleTheme();
                    setMenuMobileAberto(false);
                  }}
                  className="touch-manipulation flex w-full items-center justify-between rounded-2xl bg-zinc-50 px-4 py-3 text-left text-xs font-semibold text-zinc-900 transition active:scale-[0.99] dark:bg-zinc-900 dark:text-zinc-100"
                >
                  <span className="flex items-center gap-3">
                    {darkMode ? (
                      <Sun className="h-4 w-4 text-amber-500" />
                    ) : (
                      <Moon className="h-4 w-4 text-sky-500" />
                    )}
                    Aparência
                  </span>
                  <span className="text-[11px] font-medium text-zinc-400">
                    {darkMode ? "Modo Escuro" : "Modo Claro"}
                  </span>
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Modal de Configurações da Empresa */}
      <AnimatePresence>
        {configAberto && (
          <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setConfigAberto(false)}
              className="fixed inset-0 bg-black/40 backdrop-blur-xs"
            />
            <motion.div
              initial={{ y: 40, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 40, opacity: 0 }}
              className="relative z-10 w-full max-w-md rounded-t-[28px] border border-black/[0.08] bg-white p-5 shadow-2xl dark:border-white/[0.1] dark:bg-[#121215] sm:rounded-[28px]"
            >
              <div className="mb-4 flex items-center justify-between">
                <h3 className="text-base font-semibold text-zinc-950 dark:text-white">
                  Configurações da Empresa
                </h3>
                <button
                  type="button"
                  onClick={() => setConfigAberto(false)}
                  className="rounded-full p-1.5 text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <form onSubmit={salvarConfig} className="space-y-3.5">
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-zinc-500">
                    Nome da Empresa
                  </label>
                  <input
                    type="text"
                    value={nomeEmpresaInput}
                    onChange={(e) => setNomeEmpresaInput(e.target.value)}
                    className="w-full rounded-2xl border border-black/[0.08] bg-zinc-50 px-3.5 py-2.5 text-sm text-zinc-900 focus:outline-none dark:border-white/[0.08] dark:bg-zinc-900 dark:text-zinc-100"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-[11px] font-medium text-zinc-500">
                      Saldo Inicial — Empresa (R$)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      value={saldoInicialInput}
                      onChange={(e) => setSaldoInicialInput(e.target.value)}
                      className="w-full rounded-2xl border border-black/[0.08] bg-zinc-50 px-3.5 py-2.5 tabular-nums text-sm font-semibold text-zinc-900 focus:outline-none dark:border-white/[0.08] dark:bg-zinc-900 dark:text-zinc-100"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-medium text-zinc-500">
                      Saldo Inicial — Pessoal (R$)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      value={saldoPessoalInput}
                      onChange={(e) => setSaldoPessoalInput(e.target.value)}
                      className="w-full rounded-2xl border border-black/[0.08] bg-zinc-50 px-3.5 py-2.5 tabular-nums text-sm font-semibold text-zinc-900 focus:outline-none dark:border-white/[0.08] dark:bg-zinc-900 dark:text-zinc-100"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-2">
                  {!store.modoNuvem && (
                    <button
                      type="button"
                      onClick={() => {
                        store.resetarDemo();
                        setConfigAberto(false);
                        showToast("Dados de demonstração restaurados.");
                      }}
                      className="inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-xs font-medium text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      Restaurar Demo
                    </button>
                  )}
                  <button
                    type="submit"
                    className="ml-auto rounded-full bg-zinc-950 px-5 py-2.5 text-xs font-semibold text-white hover:bg-zinc-800 dark:bg-white dark:text-zinc-950"
                  >
                    Salvar alterações
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
