"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import {
  ArrowRight,
  Check,
  Loader2,
  Lock,
  Mic,
  Moon,
  ShieldCheck,
  Sparkles,
  Sun,
  TrendingUp,
} from "lucide-react";
import {
  getSupabaseBrowserClient,
  isSupabaseConfigured,
} from "@/lib/supabase/client";
import { cn } from "@/lib/format";
import { ManualModal } from "@/components/ManualModal";

interface LandingAuthScreenProps {
  darkMode: boolean;
  onToggleTheme: () => void;
  onAuthSuccess: (mensagem: string) => void;
  onEntrarDemo: () => void;
}

function traduzirErroAuth(message: string): string {
  const lower = message.toLowerCase();
  if (lower.includes("invalid login credentials")) {
    return "E-mail ou senha incorretos. Se é seu primeiro acesso, toque em 'Criar conta'.";
  }
  if (lower.includes("email not confirmed")) {
    return "Confirme seu e-mail no link enviado pelo Supabase antes de entrar.";
  }
  if (lower.includes("user already registered")) {
    return "Este e-mail já possui conta. Use a aba 'Entrar'.";
  }
  if (lower.includes("password should be at least")) {
    return "A senha precisa ter pelo menos 6 caracteres.";
  }
  if (lower.includes("rate limit") || lower.includes("too many requests")) {
    return "Muitas tentativas seguidas. Aguarde alguns instantes.";
  }
  return message;
}

const PLANOS = [
  {
    id: "essencial",
    nome: "Essencial",
    subtitulo: "Para fundadores e profissionais autônomos",
    preco: "97",
    destaque: false,
    itens: [
      "Comandos de voz multi-intenção ilimitados",
      "Dashboard Executivo em 3 segundos",
      "Fluxo de caixa, contas fixas e variáveis",
      "Checklist de demandas operacionais",
    ],
  },
  {
    id: "executivo",
    nome: "Executivo",
    subtitulo: "Para empresários que lideram operações em escala",
    preco: "197",
    destaque: true,
    itens: [
      "Tudo do plano Essencial",
      "IA CFO — Pergunte ao Caixa em tempo real",
      "Transcrição de áudio neural (Gemini 2.5)",
      "Backup em nuvem com criptografia e RLS",
      "Suporte prioritário para implantação",
    ],
  },
] as const;

export function LandingAuthScreen({
  darkMode,
  onToggleTheme,
  onAuthSuccess,
  onEntrarDemo,
}: LandingAuthScreenProps) {
  const [modo, setModo] = useState<"entrar" | "cadastrar">("entrar");
  const [planoSelecionado, setPlanoSelecionado] = useState<string>("executivo");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [nomeEmpresa, setNomeEmpresa] = useState("");
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [guiaAberto, setGuiaAberto] = useState(false);

  const supabaseDisponivel = isSupabaseConfigured();

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErro(null);
    setAviso(null);

    const emailLimpo = email.trim();
    if (!emailLimpo || !password) {
      setErro("Preencha e-mail e senha para acessar sua conta.");
      return;
    }

    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      setErro("Ambiente sem conexão Supabase configurada.");
      return;
    }

    setCarregando(true);
    try {
      if (modo === "entrar") {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: emailLimpo,
          password,
        });
        if (error) {
          setErro(traduzirErroAuth(error.message));
          return;
        }
        if (!data.session) {
          setErro("Verifique a confirmação do seu e-mail para entrar.");
          return;
        }
        setPassword("");
        onAuthSuccess("Bem-vindo ao GestorVoz.");
      } else {
        const { data, error } = await supabase.auth.signUp({
          email: emailLimpo,
          password,
          options: {
            emailRedirectTo:
              typeof window !== "undefined" ? window.location.origin : undefined,
            data: {
              nome_empresa: nomeEmpresa.trim() || "Minha Empresa",
              plano_interesse: planoSelecionado,
            },
          },
        });
        if (error) {
          setErro(traduzirErroAuth(error.message));
          return;
        }
        if (data.session) {
          setPassword("");
          onAuthSuccess("Conta criada! Bem-vindo ao GestorVoz.");
        } else {
          setAviso(
            "Conta criada com sucesso. Confirme o link no seu e-mail e faça login."
          );
          setModo("entrar");
        }
      }
    } catch (err) {
      setErro(
        traduzirErroAuth(
          err instanceof Error
            ? err.message
            : "Falha de conexão. Tente novamente."
        )
      );
    } finally {
      setCarregando(false);
    }
  }

  function selecionarPlano(planoId: string) {
    setPlanoSelecionado(planoId);
    setModo("cadastrar");
    setErro(null);
    setAviso(null);
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }

  return (
    <div className="relative min-h-screen overflow-x-hidden bg-[#f5f5f7] text-zinc-950 dark:bg-[#09090b] dark:text-white">
      {/* Glow azul-safira bem suave inspirado na logo */}
      <div className="pointer-events-none absolute -top-32 left-1/2 h-[420px] w-[760px] -translate-x-1/2 rounded-full bg-sky-500/[0.09] blur-[120px] dark:bg-sky-500/[0.12]" />

      {/* Navbar minimalista estilo Apple */}
      <header className="sticky top-0 z-20 border-b border-black/[0.05] bg-[#f5f5f7]/80 backdrop-blur-xl dark:border-white/[0.06] dark:bg-[#09090b]/80">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4 lg:px-8">
          <div className="flex items-center gap-2.5">
            <img
              src="/apple-touch-icon.png"
              alt="GestorVoz"
              className="h-9 w-9 rounded-xl object-cover shadow-xs ring-1 ring-black/10 dark:ring-white/15"
            />
            <span className="text-sm font-semibold tracking-tight">
              GestorVoz
            </span>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setGuiaAberto(true)}
              className="text-xs font-medium text-zinc-500 transition hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-white"
            >
              Manual
            </button>
            <a
              href="#planos"
              className="hidden text-xs font-medium text-zinc-500 transition hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-white sm:inline-block"
            >
              Planos
            </a>
            <button
              type="button"
              onClick={onEntrarDemo}
              className="text-xs font-medium text-zinc-500 transition hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-white"
            >
              Ver demo
            </button>
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label="Alternar tema"
              className="flex h-8 w-8 items-center justify-center rounded-full border border-black/[0.06] bg-white text-zinc-600 transition hover:bg-zinc-100 dark:border-white/[0.08] dark:bg-[#121215] dark:text-zinc-300"
            >
              {darkMode ? (
                <Sun className="h-3.5 w-3.5" />
              ) : (
                <Moon className="h-3.5 w-3.5" />
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Hero + Card de Login em foco total */}
      <main className="relative mx-auto max-w-6xl px-5 pb-24 pt-10 sm:pt-16 lg:px-8">
        <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-12">
          {/* Coluna Editorial (Mensagem curta de impacto) */}
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45 }}
            className="space-y-6 lg:col-span-7"
          >
            <div className="inline-flex items-center gap-2 rounded-full border border-sky-500/20 bg-white/90 px-3 py-1 text-[11px] font-semibold tracking-wide text-sky-700 dark:border-sky-400/20 dark:bg-[#121215] dark:text-sky-300">
              <span className="h-1.5 w-1.5 rounded-full bg-sky-500" />
              CFO INTELIGENTE POR VOZ
            </div>

            <h1 className="text-4xl font-semibold leading-[1.06] tracking-[-0.03em] text-zinc-950 dark:text-white sm:text-5xl lg:text-[54px]">
              Fale.
              <br />
              <span className="text-zinc-400 dark:text-zinc-500">
                O caixa obedece.
              </span>
            </h1>

            <p className="max-w-lg text-base leading-relaxed text-zinc-600 dark:text-zinc-400 sm:text-lg">
              O financeiro desenhado para empresários que não têm tempo para
              planilhas. Dite receitas, despesas e prazos em segundos — e
              decida com clareza absoluta.
            </p>

            {/* Exemplo vivo em pílula */}
            <div className="max-w-lg rounded-2xl border border-black/[0.06] bg-white/80 p-4 dark:border-white/[0.08] dark:bg-[#121215]/90">
              <div className="flex items-start gap-3">
                <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-zinc-950 text-white dark:bg-white dark:text-zinc-950">
                  <Mic className="h-3.5 w-3.5" />
                </div>
                <div className="space-y-1">
                  <p className="text-xs font-medium text-zinc-900 dark:text-zinc-100">
                    &ldquo;Paguei 300 de internet hoje, vendi 1.500 no crédito e
                    preciso pagar 2.000 de fornecedor sexta.&rdquo;
                  </p>
                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                    Extraído, categorizado e pronto para salvar em 1 toque.
                  </p>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-1 text-xs text-zinc-500 dark:text-zinc-400">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
                Dados isolados com RLS
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Sparkles className="h-3.5 w-3.5 text-zinc-400" />
                Motor Gemini 2.5 Flash
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Lock className="h-3.5 w-3.5 text-zinc-400" />
                PWA instalável no iPhone e Android
              </span>
            </div>
          </motion.div>

          {/* Coluna de Login Executivo */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: 0.08 }}
            className="lg:col-span-5"
          >
            <div className="rounded-[28px] border border-black/[0.07] bg-white p-6 shadow-[0_24px_60px_rgba(15,23,42,0.08)] dark:border-white/[0.09] dark:bg-[#121215] dark:shadow-none sm:p-7">
              <div className="mb-5">
                <h2 className="text-lg font-semibold tracking-tight text-zinc-950 dark:text-white">
                  {modo === "entrar"
                    ? "Acesse sua conta"
                    : "Ative seu GestorVoz"}
                </h2>
                <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                  {modo === "entrar"
                    ? "Entre para sincronizar seu caixa em tempo real."
                    : "Crie sua conta executiva em menos de 30 segundos."}
                </p>
              </div>

              {/* Segmented Control Entrar / Criar conta */}
              <div className="mb-5 grid grid-cols-2 gap-1 rounded-2xl bg-zinc-100 p-1 dark:bg-zinc-900">
                {(["entrar", "cadastrar"] as const).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => {
                      setModo(tab);
                      setErro(null);
                      setAviso(null);
                    }}
                    className={cn(
                      "touch-manipulation rounded-xl py-2.5 text-xs font-semibold transition",
                      modo === tab
                        ? "bg-white text-zinc-950 shadow-xs dark:bg-zinc-800 dark:text-white"
                        : "text-zinc-500 hover:text-zinc-800 dark:text-zinc-400"
                    )}
                  >
                    {tab === "entrar" ? "Entrar" : "Criar conta"}
                  </button>
                ))}
              </div>

              <form onSubmit={handleSubmit} className="space-y-3.5" noValidate>
                {modo === "cadastrar" && (
                  <div>
                    <label
                      htmlFor="landing-empresa"
                      className="mb-1 block text-[11px] font-medium text-zinc-500"
                    >
                      Nome da Empresa
                    </label>
                    <input
                      id="landing-empresa"
                      type="text"
                      autoComplete="organization"
                      value={nomeEmpresa}
                      onChange={(e) => setNomeEmpresa(e.target.value)}
                      placeholder="Ex: Grupo Horizonte Ltda"
                      className="w-full rounded-2xl border border-black/[0.08] bg-zinc-50 px-3.5 py-3 text-base text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-900 focus:bg-white focus:outline-none dark:border-white/[0.08] dark:bg-zinc-900 dark:text-zinc-100 dark:focus:border-zinc-500 sm:text-sm"
                    />
                  </div>
                )}

                <div>
                  <label
                    htmlFor="landing-email"
                    className="mb-1 block text-[11px] font-medium text-zinc-500"
                  >
                    E-mail corporativo
                  </label>
                  <input
                    id="landing-email"
                    type="email"
                    inputMode="email"
                    autoCapitalize="none"
                    autoCorrect="off"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="voce@empresa.com.br"
                    className="w-full rounded-2xl border border-black/[0.08] bg-zinc-50 px-3.5 py-3 text-base text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-900 focus:bg-white focus:outline-none dark:border-white/[0.08] dark:bg-zinc-900 dark:text-zinc-100 dark:focus:border-zinc-500 sm:text-sm"
                  />
                </div>

                <div>
                  <label
                    htmlFor="landing-password"
                    className="mb-1 block text-[11px] font-medium text-zinc-500"
                  >
                    Senha
                  </label>
                  <input
                    id="landing-password"
                    type="password"
                    autoComplete={
                      modo === "entrar" ? "current-password" : "new-password"
                    }
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Mínimo 6 caracteres"
                    className="w-full rounded-2xl border border-black/[0.08] bg-zinc-50 px-3.5 py-3 text-base text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-900 focus:bg-white focus:outline-none dark:border-white/[0.08] dark:bg-zinc-900 dark:text-zinc-100 dark:focus:border-zinc-500 sm:text-sm"
                  />
                </div>

                {erro && (
                  <p
                    role="alert"
                    className="rounded-xl bg-rose-50 px-3.5 py-2.5 text-xs leading-relaxed text-rose-600 dark:bg-rose-500/10 dark:text-rose-400"
                  >
                    {erro}
                  </p>
                )}

                {aviso && (
                  <p className="rounded-xl bg-emerald-50 px-3.5 py-2.5 text-xs leading-relaxed text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400">
                    {aviso}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={carregando || !supabaseDisponivel}
                  className="touch-manipulation inline-flex w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-sky-500 via-blue-600 to-indigo-600 py-3.5 text-sm font-semibold text-white shadow-[0_10px_24px_rgba(37,99,235,0.28)] transition active:scale-[0.98] disabled:opacity-50 hover:brightness-110"
                >
                  {carregando ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <>
                      <span>
                        {modo === "entrar"
                          ? "Entrar no GestorVoz"
                          : "Criar conta e começar"}
                      </span>
                      <ArrowRight className="h-4 w-4" />
                    </>
                  )}
                </button>
              </form>

              <div className="mt-5 border-t border-black/[0.05] pt-4 text-center dark:border-white/[0.06]">
                <button
                  type="button"
                  onClick={onEntrarDemo}
                  className="text-xs font-medium text-zinc-500 transition hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-white"
                >
                  Prefere testar antes?{" "}
                  <span className="underline underline-offset-4">
                    Explorar demonstração
                  </span>
                </button>
              </div>
            </div>
          </motion.div>
        </div>

        {/* 3 Pilares minimalistas */}
        <section className="mt-20 grid gap-4 sm:grid-cols-3">
          {[
            {
              icon: <Mic className="h-4 w-4" />,
              titulo: "Uma frase. Tudo lançado.",
              texto:
                "Fale várias movimentações de uma vez. A IA separa receitas, despesas, vencimentos e demandas automaticamente.",
            },
            {
              icon: <TrendingUp className="h-4 w-4" />,
              titulo: "Visão em 3 segundos.",
              texto:
                "Saldo em caixa, lucro do mês e alertas de vencimento em uma tela silenciosa e sem ruído visual.",
            },
            {
              icon: <Sparkles className="h-4 w-4" />,
              titulo: "Pergunte ao seu caixa.",
              texto:
                "Descubra quanto gastou com fornecedores ou o que vence amanhã apenas perguntando em voz alta.",
            },
          ].map((item) => (
            <div
              key={item.titulo}
              className="rounded-3xl border border-black/[0.06] bg-white p-6 dark:border-white/[0.07] dark:bg-[#121215]"
            >
              <div className="mb-4 flex h-9 w-9 items-center justify-center rounded-2xl bg-zinc-100 text-zinc-900 dark:bg-zinc-800 dark:text-zinc-100">
                {item.icon}
              </div>
              <h3 className="text-sm font-semibold tracking-tight text-zinc-950 dark:text-white">
                {item.titulo}
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
                {item.texto}
              </p>
            </div>
          ))}
        </section>

        {/* Loja / Planos GestorVoz */}
        <section id="planos" className="mt-20">
          <div className="mx-auto max-w-xl text-center">
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-zinc-400">
              Planos GestorVoz
            </p>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight text-zinc-950 dark:text-white sm:text-3xl">
              Simples. Transparente. Feito para escalar.
            </h2>
            <p className="mt-2 text-sm text-zinc-500 dark:text-zinc-400">
              Escolha o plano ideal para o ritmo da sua empresa. Cancele quando
              quiser.
            </p>
          </div>

          <div className="mx-auto mt-10 grid max-w-3xl gap-5 sm:grid-cols-2">
            {PLANOS.map((plano) => (
              <div
                key={plano.id}
                className={cn(
                  "flex flex-col justify-between rounded-[28px] border p-7 transition",
                  plano.destaque
                    ? "border-zinc-950 bg-zinc-950 text-white shadow-[0_24px_50px_rgba(15,23,42,0.18)] dark:border-white/20 dark:bg-[#16161b]"
                    : "border-black/[0.07] bg-white text-zinc-950 dark:border-white/[0.08] dark:bg-[#121215] dark:text-white"
                )}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-base font-semibold tracking-tight">
                      {plano.nome}
                    </h3>
                    {plano.destaque && (
                      <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-[10px] font-semibold tracking-wide text-white">
                        MAIS ESCOLHIDO
                      </span>
                    )}
                  </div>
                  <p
                    className={cn(
                      "mt-1 text-xs",
                      plano.destaque ? "text-zinc-400" : "text-zinc-500"
                    )}
                  >
                    {plano.subtitulo}
                  </p>

                  <div className="mt-6 flex items-baseline gap-1">
                    <span className="text-xs font-medium opacity-70">R$</span>
                    <span className="tabular-nums text-4xl font-semibold tracking-tight">
                      {plano.preco}
                    </span>
                    <span className="text-xs opacity-65">/mês</span>
                  </div>

                  <ul className="mt-6 space-y-2.5">
                    {plano.itens.map((beneficio) => (
                      <li
                        key={beneficio}
                        className="flex items-start gap-2.5 text-xs"
                      >
                        <Check
                          className={cn(
                            "mt-0.5 h-3.5 w-3.5 shrink-0",
                            plano.destaque
                              ? "text-emerald-400"
                              : "text-emerald-600 dark:text-emerald-400"
                          )}
                        />
                        <span
                          className={
                            plano.destaque
                              ? "text-zinc-200"
                              : "text-zinc-600 dark:text-zinc-300"
                          }
                        >
                          {beneficio}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>

                <button
                  type="button"
                  onClick={() => selecionarPlano(plano.id)}
                  className={cn(
                    "mt-8 inline-flex w-full items-center justify-center gap-2 rounded-full py-3 text-xs font-semibold transition active:scale-[0.98]",
                    plano.destaque
                      ? "bg-white text-zinc-950 hover:bg-zinc-200"
                      : "bg-zinc-950 text-white hover:bg-zinc-800 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200"
                  )}
                >
                  Começar com {plano.nome}
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </section>

        {/* Rodapé discreto */}
        <footer className="mt-20 border-t border-black/[0.06] pt-8 text-center text-xs text-zinc-400 dark:border-white/[0.06]">
          GestorVoz · Gestão financeira inteligente por voz para empresários.
        </footer>
      </main>

      <ManualModal aberto={guiaAberto} onFechar={() => setGuiaAberto(false)} />
    </div>
  );
}
