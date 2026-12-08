"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Sparkles, X } from "lucide-react";
import type { RespostaConsultaCaixa } from "@/types/finance";
import { formatBRL } from "@/lib/format";

interface ConsultaCaixaCardProps {
  consulta: RespostaConsultaCaixa | null;
  onFechar: () => void;
}

export function ConsultaCaixaCard({
  consulta,
  onFechar,
}: ConsultaCaixaCardProps) {
  return (
    <AnimatePresence>
      {consulta && (
        <motion.div
          initial={{ opacity: 0, y: -12, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -10, scale: 0.98 }}
          className="mb-5 overflow-hidden rounded-3xl border border-zinc-900/15 bg-zinc-950 p-5 text-white shadow-[0_20px_45px_rgba(15,23,42,0.2)] dark:border-white/15 dark:bg-[#16161b]"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2 text-xs font-medium text-zinc-400">
              <Sparkles className="h-3.5 w-3.5 text-emerald-400" />
              <span>&ldquo;{consulta.pergunta}&rdquo;</span>
            </div>
            <button
              type="button"
              onClick={onFechar}
              className="rounded-full p-1 text-zinc-400 hover:bg-white/10 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {typeof consulta.valor_destaque === "number" && (
            <p className="mt-3 tabular-nums text-3xl font-semibold tracking-tight text-white">
              {formatBRL(consulta.valor_destaque)}
            </p>
          )}

          <p className="mt-2 text-sm leading-relaxed text-zinc-200">
            {consulta.resposta_curta}
          </p>

          {consulta.detalhes.length > 0 && (
            <div className="mt-4 space-y-1.5 border-t border-white/10 pt-3">
              {consulta.detalhes.map((item, idx) => (
                <div
                  key={`${item.label}-${idx}`}
                  className="flex items-center justify-between text-xs"
                >
                  <span className="text-zinc-400">{item.label}</span>
                  <span className="tabular-nums font-medium text-zinc-100">
                    {item.valor}
                  </span>
                </div>
              ))}
            </div>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
