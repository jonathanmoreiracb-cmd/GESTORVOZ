"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Cloud, Loader2, LogOut, X } from "lucide-react";
import {
  getSupabaseBrowserClient,
  isSupabaseConfigured,
} from "@/lib/supabase/client";
import { cn } from "@/lib/format";

interface AuthModalProps {
  aberto: boolean;
  userEmail: string | null;
  onFechar: () => void;
  onAuthSuccess: (mensagem: string) => void;
}

function traduzirErroAuth(message: string): string {
  const lower = message.toLowerCase();
  if (lower.includes("invalid login credentials")) {
    return "E-mail ou senha incorretos. Se é seu primeiro acesso, toque em 'Criar conta'.";
  }
  if (lower.includes("email not confirmed")) {
    return "Seu e-mail ainda não foi confirmado. Verifique sua caixa de entrada (ou spam) e clique no link de confirmação.";
  }
  if (lower.includes("user already registered")) {
    return "Este e-mail já está cadastrado. Use a aba 'Entrar'.";
  }
  if (lower.includes("password should be at least")) {
    return "A senha precisa ter pelo menos 6 caracteres.";
  }
  if (lower.includes("rate limit") || lower.includes("too many requests")) {
    return "Muitas tentativas seguidas. Aguarde alguns instantes e tente novamente.";
  }
  return message;
}

export function AuthModal({
  aberto,
  userEmail,
  onFechar,
  onAuthSuccess,
}: AuthModalProps) {
  const [modo, setModo] = useState<"entrar" | "cadastrar">("entrar");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [nomeEmpresa, setNomeEmpresa] = useState("");
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);

  const supabaseDisponivel = isSupabaseConfigured();

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErro(null);
    setAviso(null);

    const emailLimpo = email.trim();
    if (!emailLimpo || !password) {
      setErro("Preencha e-mail e senha para continuar.");
      return;
    }

    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      setErro("Supabase não configurado neste ambiente.");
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
          setErro(
            "Não foi possível iniciar a sessão. Verifique se seu e-mail foi confirmado."
          );
          return;
        }
        setPassword("");
        onAuthSuccess("Conectado ao Supabase! Seus dados estão sincronizados.");
        onFechar();
      } else {
        const { data, error } = await supabase.auth.signUp({
          email: emailLimpo,
          password,
          options: {
            emailRedirectTo:
              typeof window !== "undefined" ? window.location.origin : undefined,
            data: {
              nome_empresa: nomeEmpresa.trim() || "Minha Empresa",
            },
          },
        });
        if (error) {
          setErro(traduzirErroAuth(error.message));
          return;
        }
        if (data.session) {
          setPassword("");
          onAuthSuccess("Conta criada e conectada ao Supabase!");
          onFechar();
        } else {
          setAviso(
            "Conta criada! Abra seu e-mail, clique no link de confirmação do Supabase e depois faça login."
          );
          setModo("entrar");
        }
      }
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : "Falha de conexão ao autenticar. Tente novamente.";
      setErro(traduzirErroAuth(msg));
    } finally {
      setCarregando(false);
    }
  }

  async function handleSignOut() {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;
    setCarregando(true);
    setErro(null);
    try {
      await supabase.auth.signOut();
      onAuthSuccess("Você saiu da conta. Voltando ao Modo Demo local.");
      onFechar();
    } catch {
      setErro("Não foi possível sair agora. Tente novamente.");
    } finally {
      setCarregando(false);
    }
  }

  return (
    <AnimatePresence>
      {aberto && (
        <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onFechar}
            className="fixed inset-0 bg-black/45 backdrop-blur-xs"
          />

          <motion.div
            initial={{ y: 40, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 40, opacity: 0 }}
            onClick={(e) => e.stopPropagation()}
            className="pb-safe relative z-10 max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-t-[28px] border border-black/[0.08] bg-white p-5 shadow-2xl dark:border-white/[0.1] dark:bg-[#121215] sm:rounded-[28px] sm:pb-5"
          >
            {/* Alça visual mobile */}
            <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-zinc-200 dark:bg-zinc-700 sm:hidden" />

            <div className="mb-4 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                  <Cloud className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="text-base font-semibold text-zinc-950 dark:text-white">
                    {userEmail ? "Conta na Nuvem" : "Conectar ao Supabase"}
                  </h3>
                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                    {userEmail
                      ? "Sincronização ativa com Row Level Security"
                      : "Salve suas finanças e demandas com segurança na nuvem"}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onFechar}
                aria-label="Fechar"
                className="touch-manipulation rounded-full p-2 text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {!supabaseDisponivel ? (
              <p className="rounded-2xl bg-amber-50 p-3.5 text-xs text-amber-800 dark:bg-amber-500/10 dark:text-amber-300">
                As variáveis <code>NEXT_PUBLIC_SUPABASE_URL</code> e{" "}
                <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code> ainda não estão
                configuradas neste ambiente.
              </p>
            ) : userEmail ? (
              <div className="space-y-4">
                <div className="rounded-2xl border border-black/[0.06] bg-zinc-50 p-4 dark:border-white/[0.08] dark:bg-zinc-900">
                  <span className="text-[11px] text-zinc-500">Conectado como</span>
                  <p className="mt-0.5 break-all text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                    {userEmail}
                  </p>
                </div>

                {erro && (
                  <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs text-rose-600 dark:bg-rose-500/10 dark:text-rose-400">
                    {erro}
                  </p>
                )}

                <button
                  type="button"
                  disabled={carregando}
                  onClick={handleSignOut}
                  className="touch-manipulation inline-flex w-full items-center justify-center gap-2 rounded-full border border-rose-500/20 bg-rose-500/10 py-3 text-xs font-semibold text-rose-600 transition hover:bg-rose-500/15 dark:text-rose-400"
                >
                  {carregando ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <LogOut className="h-4 w-4" />
                  )}
                  Sair da conta
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-3.5" noValidate>
                <div className="grid grid-cols-2 gap-1.5 rounded-2xl bg-zinc-100 p-1 dark:bg-zinc-900">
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
                          : "text-zinc-500 dark:text-zinc-400"
                      )}
                    >
                      {tab === "entrar" ? "Entrar" : "Criar conta"}
                    </button>
                  ))}
                </div>

                {modo === "cadastrar" && (
                  <div>
                    <label
                      htmlFor="auth-empresa"
                      className="mb-1 block text-[11px] font-medium text-zinc-500"
                    >
                      Nome da Empresa
                    </label>
                    <input
                      id="auth-empresa"
                      type="text"
                      autoComplete="organization"
                      value={nomeEmpresa}
                      onChange={(e) => setNomeEmpresa(e.target.value)}
                      placeholder="Ex: Studio Vértice Ltda"
                      className="w-full rounded-2xl border border-black/[0.08] bg-zinc-50 px-3.5 py-3 text-base text-zinc-900 focus:border-zinc-400 focus:outline-none dark:border-white/[0.08] dark:bg-zinc-900 dark:text-zinc-100 sm:text-sm"
                    />
                  </div>
                )}

                <div>
                  <label
                    htmlFor="auth-email"
                    className="mb-1 block text-[11px] font-medium text-zinc-500"
                  >
                    E-mail
                  </label>
                  <input
                    id="auth-email"
                    type="email"
                    inputMode="email"
                    autoCapitalize="none"
                    autoCorrect="off"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="voce@empresa.com.br"
                    className="w-full rounded-2xl border border-black/[0.08] bg-zinc-50 px-3.5 py-3 text-base text-zinc-900 focus:border-zinc-400 focus:outline-none dark:border-white/[0.08] dark:bg-zinc-900 dark:text-zinc-100 sm:text-sm"
                  />
                </div>

                <div>
                  <label
                    htmlFor="auth-password"
                    className="mb-1 block text-[11px] font-medium text-zinc-500"
                  >
                    Senha
                  </label>
                  <input
                    id="auth-password"
                    type="password"
                    autoComplete={
                      modo === "entrar" ? "current-password" : "new-password"
                    }
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Mínimo 6 caracteres"
                    className="w-full rounded-2xl border border-black/[0.08] bg-zinc-50 px-3.5 py-3 text-base text-zinc-900 focus:border-zinc-400 focus:outline-none dark:border-white/[0.08] dark:bg-zinc-900 dark:text-zinc-100 sm:text-sm"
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
                  disabled={carregando}
                  className="touch-manipulation inline-flex w-full items-center justify-center gap-2 rounded-full bg-zinc-950 py-3.5 text-sm font-semibold text-white transition active:scale-[0.98] disabled:opacity-50 hover:bg-zinc-800 dark:bg-white dark:text-zinc-950"
                >
                  {carregando && <Loader2 className="h-4 w-4 animate-spin" />}
                  {modo === "entrar" ? "Entrar na conta" : "Criar conta gratuita"}
                </button>
              </form>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
