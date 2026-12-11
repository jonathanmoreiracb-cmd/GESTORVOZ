"use client";

import { useCallback, useEffect, useState } from "react";
import type {
  Demanda,
  EscopoVida,
  ItemExtraidoVoz,
  NaturezaCusto,
  PrioridadeDemanda,
  Profile,
  StatusTransacao,
  TipoTransacao,
  Transacao,
} from "@/types/finance";
import {
  createInitialDemoDemandas,
  createInitialDemoProfile,
  createInitialDemoTransacoes,
} from "@/lib/demo-data";
import {
  getSupabaseBrowserClient,
  isSupabaseConfigured,
} from "@/lib/supabase/client";

const STORAGE_KEYS = {
  profile: "voxcfo_profile_v1",
  transacoes: "voxcfo_transacoes_v1",
  demandas: "voxcfo_demandas_v1",
};

export interface NovaTransacaoInput {
  tipo: TipoTransacao;
  titulo: string;
  valor: number;
  categoria: string;
  forma_pagamento: string;
  status: StatusTransacao;
  data_referencia: string;
  origem: "voz" | "manual";
  natureza_custo?: NaturezaCusto | null;
  escopo?: EscopoVida;
}

export interface NovaDemandaInput {
  titulo: string;
  prioridade: PrioridadeDemanda;
  prazo: string | null;
  escopo?: EscopoVida;
}

export function useFinanceStore() {
  const [profile, setProfile] = useState<Profile>(createInitialDemoProfile);
  const [transacoes, setTransacoes] = useState<Transacao[]>([]);
  const [demandas, setDemandas] = useState<Demanda[]>([]);
  const [loading, setLoading] = useState(true);
  const [modoNuvem, setModoNuvem] = useState(false);
  const [userEmail, setUserEmail] = useState<string | null>(null);

  const loadLocal = useCallback(() => {
    try {
      const savedProfile = localStorage.getItem(STORAGE_KEYS.profile);
      const savedTx = localStorage.getItem(STORAGE_KEYS.transacoes);
      const savedDem = localStorage.getItem(STORAGE_KEYS.demandas);

      setProfile(
        savedProfile ? JSON.parse(savedProfile) : createInitialDemoProfile()
      );
      setTransacoes(
        savedTx ? JSON.parse(savedTx) : createInitialDemoTransacoes()
      );
      setDemandas(savedDem ? JSON.parse(savedDem) : createInitialDemoDemandas());
    } catch {
      setProfile(createInitialDemoProfile());
      setTransacoes(createInitialDemoTransacoes());
      setDemandas(createInitialDemoDemandas());
    } finally {
      setLoading(false);
    }
  }, []);

  const loadFromSupabase = useCallback(async () => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      loadLocal();
      return;
    }

    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        setModoNuvem(false);
        setUserEmail(null);
        loadLocal();
        return;
      }

      setModoNuvem(true);
      setUserEmail(user.email ?? null);

      const [profileRes, txRes, demRes] = await Promise.all([
        supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(),
        supabase
          .from("transacoes")
          .select("*")
          .eq("user_id", user.id)
          .order("data_referencia", { ascending: false }),
        supabase
          .from("demandas")
          .select("*")
          .eq("user_id", user.id)
          .order("created_at", { ascending: false }),
      ]);

      if (profileRes.data) {
        setProfile({
          ...(profileRes.data as Profile),
          saldo_inicial: Number(profileRes.data.saldo_inicial) || 0,
          saldo_inicial_pessoal:
            Number(
              (profileRes.data as Profile).saldo_inicial_pessoal
            ) || 0,
        });
      } else {
        setProfile({
          id: user.id,
          nome_empresa:
            (user.user_metadata?.nome_empresa as string) || "Minha Empresa",
          saldo_inicial: 0,
          saldo_inicial_pessoal: 0,
          created_at: new Date().toISOString(),
        });
      }

      setTransacoes(
        ((txRes.data as Transacao[]) || []).map((t) => ({
          ...t,
          valor: Number(t.valor),
          escopo: t.escopo || "empresa",
        }))
      );
      setDemandas(
        ((demRes.data as Demanda[]) || []).map((d) => ({
          ...d,
          escopo: d.escopo || "empresa",
        }))
      );
    } catch {
      loadLocal();
    } finally {
      setLoading(false);
    }
  }, [loadLocal]);

  useEffect(() => {
    if (!isSupabaseConfigured()) {
      loadLocal();
      return;
    }

    loadFromSupabase();

    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(() => {
      loadFromSupabase();
    });

    return () => {
      subscription.unsubscribe();
    };
  }, [loadFromSupabase, loadLocal]);

  // Persistência automática em localStorage no modo demo local
  useEffect(() => {
    if (loading || modoNuvem) return;
    try {
      localStorage.setItem(STORAGE_KEYS.profile, JSON.stringify(profile));
      localStorage.setItem(STORAGE_KEYS.transacoes, JSON.stringify(transacoes));
      localStorage.setItem(STORAGE_KEYS.demandas, JSON.stringify(demandas));
    } catch {
      // ignora quota excedida
    }
  }, [profile, transacoes, demandas, loading, modoNuvem]);

  const adicionarTransacao = useCallback(
    async (input: NovaTransacaoInput) => {
      const novoRegistro: Transacao = {
        id: crypto.randomUUID ? crypto.randomUUID() : `tx-${Date.now()}`,
        user_id: profile.id,
        ...input,
        escopo: input.escopo || "empresa",
        created_at: new Date().toISOString(),
      };

      setTransacoes((prev) => [novoRegistro, ...prev]);

      if (modoNuvem) {
        const supabase = getSupabaseBrowserClient();
        if (supabase) {
          const basePayload = {
            user_id: profile.id,
            tipo: input.tipo,
            titulo: input.titulo,
            valor: input.valor,
            categoria: input.categoria,
            forma_pagamento: input.forma_pagamento,
            status: input.status,
            data_referencia: input.data_referencia,
            origem: input.origem,
            natureza_custo: input.natureza_custo ?? null,
          };

          let { data, error } = await supabase
            .from("transacoes")
            .insert({ ...basePayload, escopo: input.escopo || "empresa" })
            .select()
            .single();

          // Fallback seguro caso a migração da coluna escopo ainda não tenha sido aplicada no banco
          if (error) {
            const retry = await supabase
              .from("transacoes")
              .insert(basePayload)
              .select()
              .single();
            data = retry.data;
          }

          if (data) {
            setTransacoes((prev) =>
              prev.map((t) =>
                t.id === novoRegistro.id
                  ? {
                      ...(data as Transacao),
                      valor: Number(data.valor),
                      escopo: (data as Transacao).escopo || input.escopo || "empresa",
                    }
                  : t
              )
            );
          }
        }
      }
    },
    [modoNuvem, profile.id]
  );

  const adicionarDemanda = useCallback(
    async (input: NovaDemandaInput) => {
      const novaDemanda: Demanda = {
        id: crypto.randomUUID ? crypto.randomUUID() : `dem-${Date.now()}`,
        user_id: profile.id,
        titulo: input.titulo,
        prioridade: input.prioridade,
        prazo: input.prazo,
        concluida: false,
        escopo: input.escopo || "empresa",
        created_at: new Date().toISOString(),
      };

      setDemandas((prev) => [novaDemanda, ...prev]);

      if (modoNuvem) {
        const supabase = getSupabaseBrowserClient();
        if (supabase) {
          const basePayload = {
            user_id: profile.id,
            titulo: input.titulo,
            prioridade: input.prioridade,
            prazo: input.prazo,
            concluida: false,
          };

          let { data, error } = await supabase
            .from("demandas")
            .insert({ ...basePayload, escopo: input.escopo || "empresa" })
            .select()
            .single();

          if (error) {
            const retry = await supabase
              .from("demandas")
              .insert(basePayload)
              .select()
              .single();
            data = retry.data;
          }

          if (data) {
            setDemandas((prev) =>
              prev.map((d) =>
                d.id === novaDemanda.id
                  ? {
                      ...(data as Demanda),
                      escopo: (data as Demanda).escopo || input.escopo || "empresa",
                    }
                  : d
              )
            );
          }
        }
      }
    },
    [modoNuvem, profile.id]
  );

  const salvarItensVoz = useCallback(
    async (itens: ItemExtraidoVoz[]) => {
      for (const item of itens) {
        const escopoItem: EscopoVida = item.escopo || "empresa";
        if (item.intencao === "demanda") {
          await adicionarDemanda({
            titulo: item.titulo,
            prioridade: item.prioridade ?? "media",
            prazo: item.data_vencimento || null,
            escopo: escopoItem,
          });
        } else {
          const tipo: TipoTransacao =
            item.intencao === "receita" ? "receita" : "despesa";
          const status: StatusTransacao =
            item.status === "pago" ? "pago" : "pendente";
          await adicionarTransacao({
            tipo,
            titulo: item.titulo,
            valor: Number(item.valor) || 0,
            categoria: item.categoria || "Operacional",
            forma_pagamento: item.forma_pagamento || "Pix",
            status,
            data_referencia: item.data_vencimento,
            origem: "voz",
            natureza_custo:
              tipo === "despesa" ? (item.natureza_custo ?? "variavel") : null,
            escopo: escopoItem,
          });
        }
      }
    },
    [adicionarDemanda, adicionarTransacao]
  );

  const darBaixaTransacao = useCallback(
    async (id: string) => {
      setTransacoes((prev) =>
        prev.map((t) => (t.id === id ? { ...t, status: "pago" } : t))
      );

      if (modoNuvem) {
        const supabase = getSupabaseBrowserClient();
        if (supabase) {
          await supabase
            .from("transacoes")
            .update({ status: "pago" })
            .eq("id", id);
        }
      }
    },
    [modoNuvem]
  );

  const excluirTransacao = useCallback(
    async (id: string) => {
      setTransacoes((prev) => prev.filter((t) => t.id !== id));
      if (modoNuvem) {
        const supabase = getSupabaseBrowserClient();
        if (supabase) {
          await supabase.from("transacoes").delete().eq("id", id);
        }
      }
    },
    [modoNuvem]
  );

  const alternarDemanda = useCallback(
    async (id: string) => {
      let novoEstado = true;
      setDemandas((prev) =>
        prev.map((d) => {
          if (d.id === id) {
            novoEstado = !d.concluida;
            return { ...d, concluida: novoEstado };
          }
          return d;
        })
      );

      if (modoNuvem) {
        const supabase = getSupabaseBrowserClient();
        if (supabase) {
          await supabase
            .from("demandas")
            .update({ concluida: novoEstado })
            .eq("id", id);
        }
      }
    },
    [modoNuvem]
  );

  const excluirDemanda = useCallback(
    async (id: string) => {
      setDemandas((prev) => prev.filter((d) => d.id !== id));
      if (modoNuvem) {
        const supabase = getSupabaseBrowserClient();
        if (supabase) {
          await supabase.from("demandas").delete().eq("id", id);
        }
      }
    },
    [modoNuvem]
  );

  const atualizarEmpresa = useCallback(
    async (
      nome_empresa: string,
      saldo_inicial: number,
      saldo_inicial_pessoal?: number
    ) => {
      setProfile((prev) => ({
        ...prev,
        nome_empresa,
        saldo_inicial,
        saldo_inicial_pessoal:
          saldo_inicial_pessoal ?? prev.saldo_inicial_pessoal ?? 0,
      }));
      if (modoNuvem) {
        const supabase = getSupabaseBrowserClient();
        if (supabase) {
          const { error } = await supabase
            .from("profiles")
            .update({
              nome_empresa,
              saldo_inicial,
              saldo_inicial_pessoal: saldo_inicial_pessoal ?? 0,
            })
            .eq("id", profile.id);
          if (error) {
            await supabase
              .from("profiles")
              .update({ nome_empresa, saldo_inicial })
              .eq("id", profile.id);
          }
        }
      }
    },
    [modoNuvem, profile.id]
  );

  const resetarDemo = useCallback(() => {
    if (modoNuvem) return;
    localStorage.removeItem(STORAGE_KEYS.profile);
    localStorage.removeItem(STORAGE_KEYS.transacoes);
    localStorage.removeItem(STORAGE_KEYS.demandas);
    setProfile(createInitialDemoProfile());
    setTransacoes(createInitialDemoTransacoes());
    setDemandas(createInitialDemoDemandas());
  }, [modoNuvem]);

  return {
    profile,
    transacoes,
    demandas,
    loading,
    modoNuvem,
    userEmail,
    adicionarTransacao,
    adicionarDemanda,
    salvarItensVoz,
    darBaixaTransacao,
    excluirTransacao,
    alternarDemanda,
    excluirDemanda,
    atualizarEmpresa,
    resetarDemo,
    recarregarNuvem: loadFromSupabase,
  };
}
