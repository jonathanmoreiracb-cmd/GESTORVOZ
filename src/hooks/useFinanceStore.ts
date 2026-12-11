"use client";

import { useCallback, useEffect, useState } from "react";
import type {
  CompraPedido,
  CorNegocio,
  Demanda,
  EscopoVida,
  ItemChecklistCompra,
  ItemExtraidoVoz,
  NaturezaCusto,
  Negocio,
  NotaExecutiva,
  PrioridadeDemanda,
  Profile,
  StatusEntrega,
  StatusTransacao,
  TipoTransacao,
  Transacao,
} from "@/types/finance";
import {
  createInitialDemoCompras,
  createInitialDemoDemandas,
  createInitialDemoNegocios,
  createInitialDemoNotas,
  createInitialDemoProfile,
  createInitialDemoTransacoes,
} from "@/lib/demo-data";
import { blobToDataUrl, compressImageForVision } from "@/lib/image-compress";
import {
  getSupabaseBrowserClient,
  isSupabaseConfigured,
} from "@/lib/supabase/client";

const STORAGE_KEYS = {
  profile: "voxcfo_profile_v1",
  transacoes: "voxcfo_transacoes_v1",
  demandas: "voxcfo_demandas_v1",
  notas: "voxcfo_notas_v1",
  negocios: "voxcfo_negocios_v1",
  compras: "voxcfo_compras_v1",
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
  recorrente?: boolean;
}

export interface NovaDemandaInput {
  titulo: string;
  prioridade: PrioridadeDemanda;
  prazo: string | null;
  escopo?: EscopoVida;
}

export interface NovaNotaInput {
  titulo: string;
  conteudo?: string;
  tag?: string;
  escopo?: EscopoVida;
}

export interface NovoNegocioInput {
  nome: string;
  segmento: string;
  cor: CorNegocio;
}

export interface NovaCompraInput {
  negocio_id: string | null;
  negocio_nome: string;
  fornecedor: string;
  itens: string;
  itens_checklist?: ItemChecklistCompra[];
  valor: number;
  data_compra: string;
  comprovanteFile?: File | null;
  lancarNoFinanceiro?: boolean;
}

export function useFinanceStore() {
  const [profile, setProfile] = useState<Profile>(createInitialDemoProfile);
  const [transacoes, setTransacoes] = useState<Transacao[]>([]);
  const [demandas, setDemandas] = useState<Demanda[]>([]);
  const [notas, setNotas] = useState<NotaExecutiva[]>([]);
  const [negocios, setNegocios] = useState<Negocio[]>([]);
  const [compras, setCompras] = useState<CompraPedido[]>([]);
  const [loading, setLoading] = useState(true);
  const [modoNuvem, setModoNuvem] = useState(false);
  const [userEmail, setUserEmail] = useState<string | null>(null);

  const loadLocal = useCallback(() => {
    try {
      const savedProfile = localStorage.getItem(STORAGE_KEYS.profile);
      const savedTx = localStorage.getItem(STORAGE_KEYS.transacoes);
      const savedDem = localStorage.getItem(STORAGE_KEYS.demandas);
      const savedNotas = localStorage.getItem(STORAGE_KEYS.notas);
      const savedNegocios = localStorage.getItem(STORAGE_KEYS.negocios);
      const savedCompras = localStorage.getItem(STORAGE_KEYS.compras);

      setProfile(
        savedProfile ? JSON.parse(savedProfile) : createInitialDemoProfile()
      );
      setTransacoes(
        savedTx ? JSON.parse(savedTx) : createInitialDemoTransacoes()
      );
      setDemandas(savedDem ? JSON.parse(savedDem) : createInitialDemoDemandas());
      setNotas(savedNotas ? JSON.parse(savedNotas) : createInitialDemoNotas());
      setNegocios(
        savedNegocios ? JSON.parse(savedNegocios) : createInitialDemoNegocios()
      );
      setCompras(
        savedCompras ? JSON.parse(savedCompras) : createInitialDemoCompras()
      );
    } catch {
      setProfile(createInitialDemoProfile());
      setTransacoes(createInitialDemoTransacoes());
      setDemandas(createInitialDemoDemandas());
      setNotas(createInitialDemoNotas());
      setNegocios(createInitialDemoNegocios());
      setCompras(createInitialDemoCompras());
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

      const [profileRes, txRes, demRes, notasRes, negRes, cmpRes] =
        await Promise.all([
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
          supabase
            .from("notas")
            .select("*")
            .eq("user_id", user.id)
            .order("fixada", { ascending: false })
            .order("created_at", { ascending: false }),
          supabase
            .from("negocios")
            .select("*")
            .eq("user_id", user.id)
            .order("created_at", { ascending: true }),
          supabase
            .from("compras_pedidos")
            .select("*")
            .eq("user_id", user.id)
            .order("data_compra", { ascending: false }),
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
      if (!notasRes.error && notasRes.data) {
        setNotas(
          (notasRes.data as NotaExecutiva[]).map((n) => ({
            ...n,
            escopo: n.escopo || "empresa",
          }))
        );
      } else {
        try {
          const cachedNotas = localStorage.getItem(STORAGE_KEYS.notas);
          setNotas(cachedNotas ? JSON.parse(cachedNotas) : []);
        } catch {
          setNotas([]);
        }
      }

      if (!negRes.error && negRes.data) {
        setNegocios(negRes.data as Negocio[]);
      } else {
        try {
          const cached = localStorage.getItem(STORAGE_KEYS.negocios);
          setNegocios(cached ? JSON.parse(cached) : []);
        } catch {
          setNegocios([]);
        }
      }

      if (!cmpRes.error && cmpRes.data) {
        setCompras(
          (cmpRes.data as CompraPedido[]).map((c) => ({
            ...c,
            valor: Number(c.valor) || 0,
          }))
        );
      } else {
        try {
          const cached = localStorage.getItem(STORAGE_KEYS.compras);
          setCompras(cached ? JSON.parse(cached) : []);
        } catch {
          setCompras([]);
        }
      }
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
      localStorage.setItem(STORAGE_KEYS.notas, JSON.stringify(notas));
      localStorage.setItem(STORAGE_KEYS.negocios, JSON.stringify(negocios));
      localStorage.setItem(STORAGE_KEYS.compras, JSON.stringify(compras));
    } catch {
      // ignora quota excedida
    }
  }, [profile, transacoes, demandas, notas, negocios, compras, loading, modoNuvem]);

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
            .insert({
              ...basePayload,
              escopo: input.escopo || "empresa",
              recorrente: Boolean(input.recorrente),
            })
            .select()
            .single();

          // Fallback seguro caso a migração das colunas novas ainda não tenha sido aplicada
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

  const adicionarNota = useCallback(
    async (input: NovaNotaInput) => {
      const novaNota: NotaExecutiva = {
        id: crypto.randomUUID ? crypto.randomUUID() : `nota-${Date.now()}`,
        user_id: profile.id,
        titulo: input.titulo,
        conteudo: input.conteudo || "",
        tag: input.tag || "Ideia",
        escopo: input.escopo || "empresa",
        fixada: false,
        created_at: new Date().toISOString(),
      };

      setNotas((prev) => [novaNota, ...prev]);

      if (modoNuvem) {
        const supabase = getSupabaseBrowserClient();
        if (supabase) {
          const { data, error } = await supabase
            .from("notas")
            .insert({
              user_id: profile.id,
              titulo: novaNota.titulo,
              conteudo: novaNota.conteudo,
              tag: novaNota.tag,
              escopo: novaNota.escopo,
              fixada: false,
            })
            .select()
            .single();

          if (!error && data) {
            setNotas((prev) =>
              prev.map((n) =>
                n.id === novaNota.id ? (data as NotaExecutiva) : n
              )
            );
          } else {
            try {
              const current = JSON.parse(
                localStorage.getItem(STORAGE_KEYS.notas) || "[]"
              ) as NotaExecutiva[];
              localStorage.setItem(
                STORAGE_KEYS.notas,
                JSON.stringify([novaNota, ...current])
              );
            } catch {
              // ignora
            }
          }
        }
      }
    },
    [modoNuvem, profile.id]
  );

  const alternarFixarNota = useCallback(
    async (id: string) => {
      let novoEstado = true;
      setNotas((prev) =>
        prev
          .map((n) => {
            if (n.id === id) {
              novoEstado = !n.fixada;
              return { ...n, fixada: novoEstado };
            }
            return n;
          })
          .sort((a, b) => Number(b.fixada) - Number(a.fixada))
      );

      if (modoNuvem) {
        const supabase = getSupabaseBrowserClient();
        if (supabase) {
          await supabase
            .from("notas")
            .update({ fixada: novoEstado })
            .eq("id", id);
        }
      }
    },
    [modoNuvem]
  );

  const excluirNota = useCallback(
    async (id: string) => {
      setNotas((prev) => prev.filter((n) => n.id !== id));
      if (modoNuvem) {
        const supabase = getSupabaseBrowserClient();
        if (supabase) {
          await supabase.from("notas").delete().eq("id", id);
        }
      }
    },
    [modoNuvem]
  );

  const gerarRecorrentesProximoMes = useCallback(
    async (listaBase: Transacao[]): Promise<number> => {
      const recorrentes = listaBase.filter(
        (t) => t.tipo === "despesa" && t.recorrente
      );
      if (recorrentes.length === 0) return 0;

      let criadas = 0;
      for (const conta of recorrentes) {
        const [y, m, d] = conta.data_referencia.split("-").map(Number);
        if (!y || !m || !d) continue;
        const prox = new Date(y, m, Math.min(d, 28));
        const proxISO = `${prox.getFullYear()}-${String(prox.getMonth() + 1).padStart(2, "0")}-${String(prox.getDate()).padStart(2, "0")}`;

        const jaExiste = transacoes.some(
          (t) =>
            t.titulo === conta.titulo &&
            t.data_referencia.slice(0, 7) === proxISO.slice(0, 7)
        );
        if (jaExiste) continue;

        await adicionarTransacao({
          tipo: "despesa",
          titulo: conta.titulo,
          valor: Number(conta.valor),
          categoria: conta.categoria,
          forma_pagamento: conta.forma_pagamento,
          status: "pendente",
          data_referencia: proxISO,
          origem: "manual",
          natureza_custo: conta.natureza_custo ?? "fixo",
          escopo: conta.escopo || "empresa",
          recorrente: true,
        });
        criadas += 1;
      }
      return criadas;
    },
    [adicionarTransacao, transacoes]
  );

  const salvarItensVoz = useCallback(
    async (itens: ItemExtraidoVoz[]) => {
      for (const item of itens) {
        const escopoItem: EscopoVida = item.escopo || "empresa";
        if (item.intencao === "nota") {
          await adicionarNota({
            titulo: item.titulo,
            conteudo: "",
            tag: "Voz",
            escopo: escopoItem,
          });
        } else if (item.intencao === "demanda") {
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
    [adicionarDemanda, adicionarNota, adicionarTransacao]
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

  const adicionarNegocio = useCallback(
    async (input: NovoNegocioInput) => {
      const novo: Negocio = {
        id: crypto.randomUUID ? crypto.randomUUID() : `neg-${Date.now()}`,
        user_id: profile.id,
        nome: input.nome.trim(),
        segmento: input.segmento.trim() || "Empresa",
        cor: input.cor,
        created_at: new Date().toISOString(),
      };

      setNegocios((prev) => [...prev, novo]);

      if (modoNuvem) {
        const supabase = getSupabaseBrowserClient();
        if (supabase) {
          const { data, error } = await supabase
            .from("negocios")
            .insert({
              user_id: profile.id,
              nome: novo.nome,
              segmento: novo.segmento,
              cor: novo.cor,
            })
            .select()
            .single();

          if (!error && data) {
            setNegocios((prev) =>
              prev.map((n) => (n.id === novo.id ? (data as Negocio) : n))
            );
          } else {
            try {
              const curr = JSON.parse(
                localStorage.getItem(STORAGE_KEYS.negocios) || "[]"
              ) as Negocio[];
              localStorage.setItem(
                STORAGE_KEYS.negocios,
                JSON.stringify([...curr, novo])
              );
            } catch {
              // ignora
            }
          }
        }
      }
    },
    [modoNuvem, profile.id]
  );

  const excluirNegocio = useCallback(
    async (id: string) => {
      setNegocios((prev) => prev.filter((n) => n.id !== id));
      if (modoNuvem) {
        const supabase = getSupabaseBrowserClient();
        if (supabase) {
          await supabase.from("negocios").delete().eq("id", id);
        }
      }
    },
    [modoNuvem]
  );

  const adicionarCompra = useCallback(
    async (input: NovaCompraInput) => {
      let comprovanteUrl: string | null = null;

      if (input.comprovanteFile) {
        try {
          const comprimida = await compressImageForVision(input.comprovanteFile);
          if (modoNuvem) {
            const supabase = getSupabaseBrowserClient();
            if (supabase) {
              const path = `${profile.id}/${Date.now()}.jpg`;
              const { error: uploadErr } = await supabase.storage
                .from("comprovantes")
                .upload(path, comprimida, {
                  contentType: "image/jpeg",
                  upsert: false,
                });
              if (!uploadErr) {
                const { data: pub } = supabase.storage
                  .from("comprovantes")
                  .getPublicUrl(path);
                comprovanteUrl = pub.publicUrl;
              }
            }
          }
          // Fallback local comprimido se o bucket Storage ainda não foi criado ou em modo demo
          if (!comprovanteUrl) {
            comprovanteUrl = await blobToDataUrl(comprimida);
          }
        } catch {
          comprovanteUrl = null;
        }
      }

      const checklistInicial: ItemChecklistCompra[] =
        input.itens_checklist && input.itens_checklist.length > 0
          ? input.itens_checklist
          : input.itens
              .split(/\n|;|·|\+/)
              .map((s) => s.trim())
              .filter((s) => s.length > 1)
              .map((desc, idx) => ({
                id: `chk-${Date.now()}-${idx}`,
                descricao: desc,
                conferido: false,
              }));

      const novaCompra: CompraPedido = {
        id: crypto.randomUUID ? crypto.randomUUID() : `cmp-${Date.now()}`,
        user_id: profile.id,
        negocio_id: input.negocio_id,
        negocio_nome: input.negocio_nome || "Geral",
        fornecedor: input.fornecedor.trim(),
        itens: input.itens.trim(),
        itens_checklist: checklistInicial,
        valor: Number(input.valor) || 0,
        data_compra: input.data_compra,
        status_entrega: "aguardando",
        observacao_conferencia: null,
        comprovante_url: comprovanteUrl,
        conferido_em: null,
        created_at: new Date().toISOString(),
      };

      setCompras((prev) => [novaCompra, ...prev]);

      if (modoNuvem) {
        const supabase = getSupabaseBrowserClient();
        if (supabase) {
          const basePayload = {
            user_id: profile.id,
            negocio_id: input.negocio_id,
            negocio_nome: novaCompra.negocio_nome,
            fornecedor: novaCompra.fornecedor,
            itens: novaCompra.itens,
            valor: novaCompra.valor,
            data_compra: novaCompra.data_compra,
            status_entrega: "aguardando",
            comprovante_url: comprovanteUrl,
          };

          let { data, error } = await supabase
            .from("compras_pedidos")
            .insert({
              ...basePayload,
              itens_checklist: checklistInicial,
            })
            .select()
            .single();

          if (error) {
            const retry = await supabase
              .from("compras_pedidos")
              .insert(basePayload)
              .select()
              .single();
            data = retry.data;
            error = retry.error;
          }

          if (!error && data) {
            setCompras((prev) =>
              prev.map((c) =>
                c.id === novaCompra.id
                  ? {
                      ...(data as CompraPedido),
                      valor: Number(data.valor) || 0,
                      itens_checklist:
                        (data as CompraPedido).itens_checklist ||
                        checklistInicial,
                    }
                  : c
              )
            );
          } else {
            try {
              const curr = JSON.parse(
                localStorage.getItem(STORAGE_KEYS.compras) || "[]"
              ) as CompraPedido[];
              localStorage.setItem(
                STORAGE_KEYS.compras,
                JSON.stringify([novaCompra, ...curr])
              );
            } catch {
              // ignora
            }
          }
        }
      }

      if (input.lancarNoFinanceiro && novaCompra.valor > 0) {
        await adicionarTransacao({
          tipo: "despesa",
          titulo: `[${novaCompra.negocio_nome}] ${novaCompra.fornecedor} — ${novaCompra.itens.slice(0, 60)}`,
          valor: novaCompra.valor,
          categoria: "Fornecedores",
          forma_pagamento: "Pix",
          status: "pago",
          data_referencia: novaCompra.data_compra,
          origem: "manual",
          natureza_custo: "variavel",
          escopo: "empresa",
        });
      }
    },
    [adicionarTransacao, modoNuvem, profile.id]
  );

  const conferirCompra = useCallback(
    async (
      id: string,
      status_entrega: StatusEntrega,
      observacao_conferencia?: string
    ) => {
      const agora = new Date().toISOString();
      setCompras((prev) =>
        prev.map((c) =>
          c.id === id
            ? {
                ...c,
                status_entrega,
                observacao_conferencia:
                  observacao_conferencia !== undefined
                    ? observacao_conferencia
                    : c.observacao_conferencia,
                conferido_em: status_entrega === "aguardando" ? null : agora,
              }
            : c
        )
      );

      if (modoNuvem) {
        const supabase = getSupabaseBrowserClient();
        if (supabase) {
          await supabase
            .from("compras_pedidos")
            .update({
              status_entrega,
              observacao_conferencia: observacao_conferencia ?? null,
              conferido_em: status_entrega === "aguardando" ? null : agora,
            })
            .eq("id", id);
        }
      }
    },
    [modoNuvem]
  );

  const alternarItemChecklistCompra = useCallback(
    async (compraId: string, itemId: string) => {
      let novoChecklist: ItemChecklistCompra[] = [];
      let novoStatus: StatusEntrega = "aguardando";
      let todosConferidos = false;

      setCompras((prev) =>
        prev.map((c) => {
          if (c.id !== compraId) return c;
          novoChecklist = (c.itens_checklist || []).map((item) =>
            item.id === itemId ? { ...item, conferido: !item.conferido } : item
          );
          todosConferidos =
            novoChecklist.length > 0 && novoChecklist.every((i) => i.conferido);
          novoStatus = todosConferidos
            ? "conferido"
            : c.status_entrega === "divergencia"
              ? "divergencia"
              : "aguardando";
          return {
            ...c,
            itens_checklist: novoChecklist,
            status_entrega: novoStatus,
            conferido_em: todosConferidos ? new Date().toISOString() : null,
          };
        })
      );

      if (modoNuvem) {
        const supabase = getSupabaseBrowserClient();
        if (supabase) {
          await supabase
            .from("compras_pedidos")
            .update({
              itens_checklist: novoChecklist,
              status_entrega: novoStatus,
              conferido_em: todosConferidos ? new Date().toISOString() : null,
            })
            .eq("id", compraId);
        }
      }
    },
    [modoNuvem]
  );

  const excluirCompra = useCallback(
    async (id: string) => {
      setCompras((prev) => prev.filter((c) => c.id !== id));
      if (modoNuvem) {
        const supabase = getSupabaseBrowserClient();
        if (supabase) {
          await supabase.from("compras_pedidos").delete().eq("id", id);
        }
      }
    },
    [modoNuvem]
  );

  const resetarDemo = useCallback(() => {
    if (modoNuvem) return;
    localStorage.removeItem(STORAGE_KEYS.profile);
    localStorage.removeItem(STORAGE_KEYS.transacoes);
    localStorage.removeItem(STORAGE_KEYS.demandas);
    localStorage.removeItem(STORAGE_KEYS.notas);
    localStorage.removeItem(STORAGE_KEYS.negocios);
    localStorage.removeItem(STORAGE_KEYS.compras);
    setProfile(createInitialDemoProfile());
    setTransacoes(createInitialDemoTransacoes());
    setDemandas(createInitialDemoDemandas());
    setNotas(createInitialDemoNotas());
    setNegocios(createInitialDemoNegocios());
    setCompras(createInitialDemoCompras());
  }, [modoNuvem]);

  return {
    profile,
    transacoes,
    demandas,
    notas,
    negocios,
    compras,
    loading,
    modoNuvem,
    userEmail,
    adicionarTransacao,
    adicionarDemanda,
    adicionarNota,
    alternarFixarNota,
    excluirNota,
    adicionarNegocio,
    excluirNegocio,
    adicionarCompra,
    conferirCompra,
    alternarItemChecklistCompra,
    excluirCompra,
    gerarRecorrentesProximoMes,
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
