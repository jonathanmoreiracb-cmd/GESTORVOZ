"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowLeftRight,
  CheckSquare,
  Keyboard,
  LayoutDashboard,
  Loader2,
  Mic,
  Receipt,
  Send,
  Square,
  X,
} from "lucide-react";
import type { AbaAtiva } from "@/types/finance";
import { cn } from "@/lib/format";

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: SpeechRecognitionResultLike;
  };
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

interface VoiceRecorderDockProps {
  abaAtiva: AbaAtiva;
  onChangeAba: (aba: AbaAtiva) => void;
  processando: boolean;
  pendenciasCount: number;
  onEnviarTexto: (texto: string) => void;
  onEnviarAudio: (blob: Blob) => void;
}

const WAVE_BARS = [0.4, 0.85, 0.6, 1, 0.5, 0.9, 0.45, 0.75, 0.55];

export function VoiceRecorderDock({
  abaAtiva,
  onChangeAba,
  processando,
  pendenciasCount,
  onEnviarTexto,
  onEnviarAudio,
}: VoiceRecorderDockProps) {
  const [gravando, setGravando] = useState(false);
  const [transcricaoParcial, setTranscricaoParcial] = useState("");
  const [modoTextoRapido, setModoTextoRapido] = useState(false);
  const [textoDigitado, setTextoDigitado] = useState("");
  const [erroMic, setErroMic] = useState<string | null>(null);

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const finalTranscriptRef = useRef("");
  const usandoMediaFallbackRef = useRef(false);
  const canceladoRef = useRef(false);
  const enviadoRef = useRef(false);

  function enviarSeHouverTexto() {
    if (canceladoRef.current || enviadoRef.current) return;
    const textoFinal = finalTranscriptRef.current.trim();
    if (textoFinal.length >= 2) {
      enviadoRef.current = true;
      onEnviarTexto(textoFinal);
    }
  }

  useEffect(() => {
    return () => {
      recognitionRef.current?.stop();
      if (
        mediaRecorderRef.current &&
        mediaRecorderRef.current.state !== "inactive"
      ) {
        mediaRecorderRef.current.stop();
      }
    };
  }, []);

  async function iniciarGravacao() {
    if (processando) return;
    setErroMic(null);
    setModoTextoRapido(false);
    setTranscricaoParcial("");
    finalTranscriptRef.current = "";
    usandoMediaFallbackRef.current = false;
    canceladoRef.current = false;
    enviadoRef.current = false;

    if (typeof navigator !== "undefined" && "vibrate" in navigator) {
      navigator.vibrate(20);
    }

    const SpeechRecognitionCtor =
      typeof window !== "undefined"
        ? ((window as unknown as Record<string, unknown>).SpeechRecognition ||
            (window as unknown as Record<string, unknown>)
              .webkitSpeechRecognition)
        : null;

    if (typeof SpeechRecognitionCtor === "function") {
      try {
        const recognition = new (SpeechRecognitionCtor as new () => SpeechRecognitionLike)();
        recognition.lang = "pt-BR";
        recognition.continuous = true;
        recognition.interimResults = true;

        recognition.onresult = (event) => {
          let finalPart = "";
          let interimPart = "";
          for (let i = 0; i < event.results.length; i++) {
            const res = event.results[i];
            if (res.isFinal) {
              finalPart += res[0].transcript + " ";
            } else {
              interimPart += res[0].transcript;
            }
          }
          finalTranscriptRef.current = (finalPart + interimPart).trim();
          setTranscricaoParcial(finalTranscriptRef.current);
        };

        recognition.onerror = (event) => {
          if (event.error === "not-allowed") {
            setErroMic("Permissão de microfone negada. Use o modo texto abaixo.");
          } else if (event.error !== "no-speech" && event.error !== "aborted") {
            setErroMic("Não foi possível captar o áudio. Tente novamente.");
          }
          setGravando(false);
        };

        recognition.onend = () => {
          setGravando(false);
          enviarSeHouverTexto();
        };

        recognitionRef.current = recognition;
        recognition.start();
        setGravando(true);
        return;
      } catch {
        // segue para fallback MediaRecorder
      }
    }

    // Fallback: MediaRecorder para envio de áudio diretamente ao Gemini
    if (
      typeof navigator !== "undefined" &&
      navigator.mediaDevices?.getUserMedia &&
      typeof MediaRecorder !== "undefined"
    ) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        const recorder = new MediaRecorder(stream);
        audioChunksRef.current = [];
        usandoMediaFallbackRef.current = true;

        recorder.ondataavailable = (e) => {
          if (e.data.size > 0) audioChunksRef.current.push(e.data);
        };

        recorder.onstop = () => {
          stream.getTracks().forEach((t) => t.stop());
          const blob = new Blob(audioChunksRef.current, {
            type: recorder.mimeType || "audio/webm",
          });
          if (blob.size > 0) {
            onEnviarAudio(blob);
          }
        };

        mediaRecorderRef.current = recorder;
        recorder.start();
        setGravando(true);
        return;
      } catch {
        setErroMic("Microfone indisponível. Digite seu comando de voz abaixo.");
        setModoTextoRapido(true);
      }
    } else {
      setErroMic(
        "Seu navegador não suporta gravação direta. Digite seu comando natural."
      );
      setModoTextoRapido(true);
    }
  }

  function finalizarGravacao() {
    if (!gravando) return;
    setGravando(false);

    if (typeof navigator !== "undefined" && "vibrate" in navigator) {
      navigator.vibrate(15);
    }

    if (usandoMediaFallbackRef.current && mediaRecorderRef.current) {
      if (mediaRecorderRef.current.state !== "inactive") {
        mediaRecorderRef.current.stop();
      }
      return;
    }

    recognitionRef.current?.stop();
    // Envia imediatamente se já houver transcrição captada (0ms de espera)
    if (finalTranscriptRef.current.trim().length >= 2) {
      enviarSeHouverTexto();
    } else {
      setTimeout(() => {
        enviarSeHouverTexto();
      }, 150);
    }
  }

  function cancelarGravacao() {
    canceladoRef.current = true;
    setGravando(false);
    setTranscricaoParcial("");
    finalTranscriptRef.current = "";
    recognitionRef.current?.stop();
    if (
      mediaRecorderRef.current &&
      mediaRecorderRef.current.state !== "inactive"
    ) {
      mediaRecorderRef.current.onstop = null;
      mediaRecorderRef.current.stop();
    }
  }

  function handleSubmitTextoRapido(e: React.FormEvent) {
    e.preventDefault();
    const limpo = textoDigitado.trim();
    if (!limpo) return;
    setTextoDigitado("");
    setModoTextoRapido(false);
    onEnviarTexto(limpo);
  }

  const exemploMultiIntencao =
    "Paguei 300 reais de internet hoje, vendi 1.500 no crédito e preciso pagar 2.000 de fornecedor sexta-feira";

  return (
    <>
      {/* Painel flutuante de escuta ativa / texto natural */}
      <AnimatePresence>
        {(gravando || modoTextoRapido || erroMic) && (
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.98 }}
            transition={{ type: "spring", stiffness: 360, damping: 28 }}
            className="fixed inset-x-0 bottom-24 z-40 mx-auto max-w-lg px-4"
          >
            <div className="rounded-3xl border border-black/[0.08] bg-white/95 p-4 shadow-[0_20px_50px_rgba(15,23,42,0.16)] backdrop-blur-2xl dark:border-white/[0.1] dark:bg-[#16161a]/95">
              {gravando ? (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="relative flex h-2.5 w-2.5">
                        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-rose-500 opacity-75" />
                        <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-rose-500" />
                      </span>
                      <span className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                        Ouvindo seu comando...
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={cancelarGravacao}
                      className="rounded-full p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800"
                      title="Cancelar"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>

                  {/* Ondas sonoras animadas */}
                  <div className="flex h-10 items-center justify-center gap-1.5">
                    {WAVE_BARS.map((peak, idx) => (
                      <motion.span
                        key={idx}
                        animate={{
                          height: ["20%", `${Math.round(peak * 100)}%`, "25%"],
                        }}
                        transition={{
                          repeat: Infinity,
                          duration: 0.75 + (idx % 3) * 0.15,
                          ease: "easeInOut",
                          delay: idx * 0.06,
                        }}
                        className="w-1 rounded-full bg-zinc-900 dark:bg-white"
                      />
                    ))}
                  </div>

                  <p className="min-h-[1.5rem] text-center text-sm text-zinc-700 dark:text-zinc-200">
                    {transcricaoParcial ||
                      "Fale naturalmente: receitas, despesas, contas a pagar, tarefas ou perguntas..."}
                  </p>

                  <div className="flex items-center justify-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={finalizarGravacao}
                      className="inline-flex items-center gap-1.5 rounded-full bg-zinc-950 px-5 py-2 text-xs font-medium text-white transition active:scale-95 dark:bg-white dark:text-zinc-950"
                    >
                      <Square className="h-3 w-3 fill-current" />
                      Concluir e extrair
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                      Comando natural por texto
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setModoTextoRapido(false);
                        setErroMic(null);
                      }}
                      className="rounded-full p-1 text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>

                  {erroMic && (
                    <p className="text-xs text-amber-600 dark:text-amber-400">
                      {erroMic}
                    </p>
                  )}

                  <form onSubmit={handleSubmitTextoRapido} className="space-y-2.5">
                    <textarea
                      rows={2}
                      value={textoDigitado}
                      onChange={(e) => setTextoDigitado(e.target.value)}
                      placeholder="Ex: Paguei 300 de internet hoje, vendi 1.500 no crédito e preciso pagar 2.000 de fornecedor sexta-feira"
                      className="w-full resize-none rounded-2xl border border-black/[0.08] bg-zinc-50 px-3.5 py-2.5 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-400 focus:outline-none dark:border-white/[0.08] dark:bg-zinc-900 dark:text-zinc-100"
                    />
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => setTextoDigitado(exemploMultiIntencao)}
                        className="text-[11px] font-medium text-zinc-500 underline-offset-4 hover:text-zinc-900 hover:underline dark:text-zinc-400 dark:hover:text-zinc-200"
                      >
                        Testar exemplo multi-intenção
                      </button>
                      <button
                        type="submit"
                        disabled={!textoDigitado.trim()}
                        className="inline-flex items-center gap-1.5 rounded-full bg-zinc-950 px-4 py-2 text-xs font-medium text-white transition disabled:opacity-40 dark:bg-white dark:text-zinc-950"
                      >
                        <Send className="h-3.5 w-3.5" />
                        Processar
                      </button>
                    </div>
                  </form>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Dock Inferior Fixo */}
      <nav
        aria-label="Navegação principal"
        className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-black/[0.06] bg-white/85 backdrop-blur-2xl dark:border-white/[0.08] dark:bg-[#0e0e11]/85"
      >
        <div className="mx-auto flex max-w-xl items-center justify-between px-3 pt-2">
          {/* Esquerda */}
          <div className="flex flex-1 items-center justify-around">
            <DockTab
              active={abaAtiva === "dashboard"}
              onClick={() => onChangeAba("dashboard")}
              icon={<LayoutDashboard className="h-5 w-5" />}
              label="Início"
            />
            <DockTab
              active={abaAtiva === "fluxo"}
              onClick={() => onChangeAba("fluxo")}
              icon={<ArrowLeftRight className="h-5 w-5" />}
              label="Fluxo"
            />
          </div>

          {/* Botão Central de Voz */}
          <div className="relative -mt-8 flex flex-col items-center px-2">
            {gravando && (
              <motion.span
                initial={{ scale: 0.9, opacity: 0.6 }}
                animate={{ scale: 1.55, opacity: 0 }}
                transition={{ repeat: Infinity, duration: 1.3, ease: "easeOut" }}
                className="pointer-events-none absolute top-0 h-16 w-16 rounded-full bg-rose-500/40"
              />
            )}

            <motion.button
              type="button"
              whileTap={{ scale: 0.92 }}
              onClick={() => {
                if (gravando) finalizarGravacao();
                else iniciarGravacao();
              }}
              disabled={processando}
              aria-label={
                gravando ? "Parar gravação de voz" : "Iniciar comando de voz"
              }
              className={cn(
                "relative flex h-16 w-16 items-center justify-center rounded-full shadow-[0_12px_30px_rgba(15,23,42,0.28)] ring-4 ring-[#f5f5f7] transition-colors dark:ring-[#09090b]",
                gravando
                  ? "bg-rose-500 text-white"
                  : "bg-zinc-950 text-white hover:bg-zinc-800 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200"
              )}
            >
              {processando ? (
                <Loader2 className="h-6 w-6 animate-spin" />
              ) : gravando ? (
                <Square className="h-5 w-5 fill-current" />
              ) : (
                <Mic className="h-6 w-6" />
              )}
            </motion.button>

            <button
              type="button"
              onClick={() => setModoTextoRapido((v) => !v)}
              className="mt-1 inline-flex items-center gap-1 text-[10px] font-medium text-zinc-400 transition hover:text-zinc-700 dark:hover:text-zinc-200"
              title="Digitar comando natural"
            >
              <Keyboard className="h-2.5 w-2.5" />
              <span>{gravando ? "Ouvindo" : "Falar / Digitar"}</span>
            </button>
          </div>

          {/* Direita */}
          <div className="flex flex-1 items-center justify-around">
            <DockTab
              active={abaAtiva === "contas"}
              onClick={() => onChangeAba("contas")}
              icon={<Receipt className="h-5 w-5" />}
              label="Contas"
            />
            <DockTab
              active={abaAtiva === "demandas"}
              onClick={() => onChangeAba("demandas")}
              icon={<CheckSquare className="h-5 w-5" />}
              label="Demandas"
              badge={pendenciasCount > 0 ? pendenciasCount : undefined}
            />
          </div>
        </div>
      </nav>
    </>
  );
}

function DockTab({
  active,
  onClick,
  icon,
  label,
  badge,
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
  badge?: number;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "relative flex flex-col items-center gap-0.5 rounded-2xl px-3 py-1.5 transition",
        active
          ? "text-zinc-950 dark:text-white"
          : "text-zinc-400 hover:text-zinc-700 dark:text-zinc-500 dark:hover:text-zinc-300"
      )}
    >
      <div className="relative">
        {icon}
        {badge !== undefined && (
          <span className="absolute -right-2 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-zinc-950 px-1 text-[9px] font-bold text-white dark:bg-white dark:text-zinc-950">
            {badge}
          </span>
        )}
      </div>
      <span className="text-[10px] font-medium">{label}</span>
    </button>
  );
}
