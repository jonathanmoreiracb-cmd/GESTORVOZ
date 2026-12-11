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
  Sparkles,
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
  maxAlternatives?: number;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort?: () => void;
}

type ModoCaptura = "hd" | "rapido";

interface VoiceRecorderDockProps {
  abaAtiva: AbaAtiva;
  onChangeAba: (aba: AbaAtiva) => void;
  processando: boolean;
  pendenciasCount: number;
  onEnviarTexto: (texto: string) => void;
  onEnviarAudio: (blob: Blob) => void;
}

const WAVE_BARS = [0.4, 0.85, 0.6, 1, 0.5, 0.9, 0.45, 0.75, 0.55];

function isMobileDevice(): boolean {
  if (typeof navigator === "undefined") return false;
  return /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
}

function getPreferredAudioMimeType(): string {
  if (typeof MediaRecorder === "undefined") return "audio/webm";
  const candidates = [
    "audio/webm;codecs=opus",
    "audio/webm",
    "audio/mp4",
    "audio/ogg;codecs=opus",
  ];
  for (const type of candidates) {
    if (
      typeof MediaRecorder.isTypeSupported === "function" &&
      MediaRecorder.isTypeSupported(type)
    ) {
      return type;
    }
  }
  return "";
}

/**
 * Junta os resultados da Web Speech API evitando o bug clássico do Android Chrome
 * que repete segmentos anteriores dentro de event.results.
 */
function mergeSpeechResults(results: SpeechRecognitionEventLike["results"]): string {
  const finais: string[] = [];
  let parcial = "";

  for (let i = 0; i < results.length; i++) {
    const res = results[i];
    const texto = (res[0]?.transcript || "").trim();
    if (!texto) continue;

    if (res.isFinal) {
      const ultimo = finais[finais.length - 1];
      if (!ultimo) {
        finais.push(texto);
      } else if (texto.toLowerCase().startsWith(ultimo.toLowerCase())) {
        // Android Chrome às vezes reenvia a frase inteira acumulada no último slot
        finais[finais.length - 1] = texto;
      } else if (!ultimo.toLowerCase().endsWith(texto.toLowerCase())) {
        finais.push(texto);
      }
    } else {
      parcial = texto;
    }
  }

  const base = finais.join(" ").trim();
  if (!parcial) return base;
  if (!base) return parcial;
  if (parcial.toLowerCase().startsWith(base.toLowerCase())) return parcial;
  if (base.toLowerCase().endsWith(parcial.toLowerCase())) return base;
  return `${base} ${parcial}`.trim();
}

export function VoiceRecorderDock({
  abaAtiva,
  onChangeAba,
  processando,
  pendenciasCount,
  onEnviarTexto,
  onEnviarAudio,
}: VoiceRecorderDockProps) {
  const [gravando, setGravando] = useState(false);
  const [modoCaptura, setModoCaptura] = useState<ModoCaptura>("rapido");
  const [transcricaoParcial, setTranscricaoParcial] = useState("");
  const [segundosGravando, setSegundosGravando] = useState(0);
  const [modoTextoRapido, setModoTextoRapido] = useState(false);
  const [textoDigitado, setTextoDigitado] = useState("");
  const [erroMic, setErroMic] = useState<string | null>(null);

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const finalTranscriptRef = useRef("");
  const usandoMediaRecorderRef = useRef(false);
  const canceladoRef = useRef(false);
  const enviadoRef = useRef(false);
  const sessionIdRef = useRef(0);

  // Carrega preferência do usuário; padrão sempre "rapido" (Voz ao vivo + Gemini texto: rápido e preciso)
  useEffect(() => {
    try {
      const saved = localStorage.getItem("voxcfo_voice_mode_v2") as ModoCaptura | null;
      if (saved === "hd" || saved === "rapido") {
        setModoCaptura(saved);
      }
    } catch {
      // ignora
    }
  }, []);

  // Contador de segundos durante gravação
  useEffect(() => {
    if (!gravando) {
      setSegundosGravando(0);
      return;
    }
    const timer = setInterval(() => {
      setSegundosGravando((s) => s + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [gravando]);

  // Limpeza ao desmontar
  useEffect(() => {
    return () => {
      recognitionRef.current?.abort?.();
      if (
        mediaRecorderRef.current &&
        mediaRecorderRef.current.state !== "inactive"
      ) {
        mediaRecorderRef.current.stop();
      }
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  function alternarModoCaptura(novoModo: ModoCaptura) {
    setModoCaptura(novoModo);
    try {
      localStorage.setItem("voxcfo_voice_mode_v2", novoModo);
    } catch {
      // ignora
    }
  }

  function enviarSeHouverTexto(sessionId: number) {
    if (sessionId !== sessionIdRef.current) return;
    if (canceladoRef.current || enviadoRef.current) return;
    const textoFinal = finalTranscriptRef.current.trim();
    if (textoFinal.length >= 2) {
      enviadoRef.current = true;
      onEnviarTexto(textoFinal);
    }
  }

  async function iniciarMediaRecorder(sessionId: number): Promise<boolean> {
    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === "undefined"
    ) {
      return false;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });

      if (sessionId !== sessionIdRef.current) {
        stream.getTracks().forEach((t) => t.stop());
        return false;
      }

      const mimeType = getPreferredAudioMimeType();
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);

      streamRef.current = stream;
      audioChunksRef.current = [];
      usandoMediaRecorderRef.current = true;

      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) {
          audioChunksRef.current.push(e.data);
        }
      };

      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
        if (canceladoRef.current || sessionId !== sessionIdRef.current) return;

        const finalType = recorder.mimeType || mimeType || "audio/webm";
        const blob = new Blob(audioChunksRef.current, { type: finalType });
        if (blob.size > 1500) {
          onEnviarAudio(blob);
        } else {
          setErroMic("Áudio muito curto. Fale um pouco mais perto do microfone.");
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start(250);
      setGravando(true);
      return true;
    } catch {
      return false;
    }
  }

  async function iniciarGravacao() {
    if (processando) return;

    // Encerra qualquer sessão anterior antes de iniciar outra
    recognitionRef.current?.abort?.();
    if (
      mediaRecorderRef.current &&
      mediaRecorderRef.current.state !== "inactive"
    ) {
      mediaRecorderRef.current.onstop = null;
      mediaRecorderRef.current.stop();
    }
    streamRef.current?.getTracks().forEach((t) => t.stop());

    const sessionId = ++sessionIdRef.current;
    setErroMic(null);
    setModoTextoRapido(false);
    setTranscricaoParcial("");
    finalTranscriptRef.current = "";
    usandoMediaRecorderRef.current = false;
    canceladoRef.current = false;
    enviadoRef.current = false;

    if (typeof navigator !== "undefined" && "vibrate" in navigator) {
      navigator.vibrate(20);
    }

    // Modo Alta Precisão (Áudio HD): grava áudio limpo com supressão de ruído e envia direto ao Gemini 2.5 Flash
    if (modoCaptura === "hd") {
      const ok = await iniciarMediaRecorder(sessionId);
      if (ok) return;
      // se falhar (ex: permissão ou browser antigo), tenta Web Speech abaixo
    }

    const SpeechRecognitionCtor =
      typeof window !== "undefined"
        ? ((window as unknown as Record<string, unknown>).SpeechRecognition ||
            (window as unknown as Record<string, unknown>)
              .webkitSpeechRecognition)
        : null;

    if (typeof SpeechRecognitionCtor === "function") {
      try {
        const recognition =
          new (SpeechRecognitionCtor as new () => SpeechRecognitionLike)();
        const mobile = isMobileDevice();
        recognition.lang = "pt-BR";
        // No mobile, continuous=false evita o bug de duplicação de palavras do Android Chrome
        recognition.continuous = !mobile;
        recognition.interimResults = true;
        recognition.maxAlternatives = 1;

        recognition.onresult = (event) => {
          if (sessionId !== sessionIdRef.current) return;
          const texto = mergeSpeechResults(event.results);
          finalTranscriptRef.current = texto;
          setTranscricaoParcial(texto);
        };

        recognition.onerror = (event) => {
          if (sessionId !== sessionIdRef.current) return;
          if (event.error === "not-allowed") {
            setErroMic("Permissão de microfone negada. Libere nas configurações ou digite abaixo.");
          } else if (event.error === "no-speech") {
            setErroMic("Não ouvi nada. Toque no microfone e fale novamente.");
          } else if (event.error !== "aborted") {
            setErroMic("Falha no microfone. Tente o modo Áudio HD ou digite abaixo.");
          }
          setGravando(false);
        };

        recognition.onend = () => {
          if (sessionId !== sessionIdRef.current) return;
          setGravando(false);
          enviarSeHouverTexto(sessionId);
        };

        recognitionRef.current = recognition;
        recognition.start();
        setGravando(true);
        return;
      } catch {
        // segue para fallback MediaRecorder
      }
    }

    // Fallback MediaRecorder se Web Speech não existir
    const okFallback = await iniciarMediaRecorder(sessionId);
    if (!okFallback) {
      setErroMic(
        "Microfone indisponível neste navegador. Digite seu comando natural abaixo."
      );
      setModoTextoRapido(true);
    }
  }

  function finalizarGravacao() {
    if (!gravando) return;
    const sessionId = sessionIdRef.current;
    setGravando(false);

    if (typeof navigator !== "undefined" && "vibrate" in navigator) {
      navigator.vibrate(15);
    }

    if (usandoMediaRecorderRef.current && mediaRecorderRef.current) {
      if (mediaRecorderRef.current.state !== "inactive") {
        mediaRecorderRef.current.stop();
      }
      return;
    }

    recognitionRef.current?.stop();
    if (finalTranscriptRef.current.trim().length >= 2) {
      enviarSeHouverTexto(sessionId);
    } else {
      setTimeout(() => {
        enviarSeHouverTexto(sessionId);
      }, 150);
    }
  }

  function cancelarGravacao() {
    canceladoRef.current = true;
    sessionIdRef.current += 1;
    setGravando(false);
    setTranscricaoParcial("");
    finalTranscriptRef.current = "";
    recognitionRef.current?.abort?.();
    if (
      mediaRecorderRef.current &&
      mediaRecorderRef.current.state !== "inactive"
    ) {
      mediaRecorderRef.current.onstop = null;
      mediaRecorderRef.current.stop();
    }
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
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
            initial={{ opacity: 0, y: 18, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 14, scale: 0.98 }}
            transition={{ duration: 0.16, ease: "easeOut" }}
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
                        {usandoMediaRecorderRef.current
                          ? `Gravando Áudio HD · 0:${String(segundosGravando).padStart(2, "0")}`
                          : "Ouvindo ao vivo..."}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={cancelarGravacao}
                      className="touch-manipulation rounded-full p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800"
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
                          duration: 0.7 + (idx % 3) * 0.14,
                          ease: "easeInOut",
                          delay: idx * 0.05,
                        }}
                        className="w-1 rounded-full bg-zinc-900 dark:bg-white"
                      />
                    ))}
                  </div>

                  <p className="min-h-[1.5rem] text-center text-sm text-zinc-700 dark:text-zinc-200">
                    {usandoMediaRecorderRef.current
                      ? "Fale normalmente. Ao terminar, toque em Concluir para transcrição neural."
                      : transcricaoParcial ||
                        "Fale naturalmente: receitas, despesas, contas a pagar ou perguntas..."}
                  </p>

                  <div className="flex items-center justify-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={finalizarGravacao}
                      className="touch-manipulation inline-flex items-center gap-1.5 rounded-full bg-zinc-950 px-5 py-2.5 text-xs font-semibold text-white transition active:scale-95 dark:bg-white dark:text-zinc-950"
                    >
                      <Square className="h-3 w-3 fill-current" />
                      Concluir e extrair
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                      Comando de Voz &amp; Texto
                    </span>

                    <div className="flex items-center gap-1.5">
                      {/* Seletor de precisão de voz */}
                      <div className="inline-flex rounded-full bg-zinc-100 p-0.5 text-[10px] font-semibold dark:bg-zinc-800">
                        <button
                          type="button"
                          onClick={() => alternarModoCaptura("hd")}
                          className={cn(
                            "inline-flex items-center gap-1 rounded-full px-2.5 py-1 transition",
                            modoCaptura === "hd"
                              ? "bg-zinc-950 text-white dark:bg-white dark:text-zinc-950"
                              : "text-zinc-500 dark:text-zinc-400"
                          )}
                        >
                          <Sparkles className="h-2.5 w-2.5" />
                          Áudio HD
                        </button>
                        <button
                          type="button"
                          onClick={() => alternarModoCaptura("rapido")}
                          className={cn(
                            "rounded-full px-2.5 py-1 transition",
                            modoCaptura === "rapido"
                              ? "bg-zinc-950 text-white dark:bg-white dark:text-zinc-950"
                              : "text-zinc-500 dark:text-zinc-400"
                          )}
                        >
                          Ao vivo
                        </button>
                      </div>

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
                  </div>

                  {erroMic && (
                    <p className="text-xs text-amber-600 dark:text-amber-400">
                      {erroMic}
                    </p>
                  )}

                  <form
                    onSubmit={handleSubmitTextoRapido}
                    className="space-y-2.5"
                  >
                    <textarea
                      rows={2}
                      value={textoDigitado}
                      onChange={(e) => setTextoDigitado(e.target.value)}
                      placeholder="Ex: Paguei 300 de internet hoje, vendi 1.500 no crédito e preciso pagar 2.000 de fornecedor sexta-feira"
                      className="w-full resize-none rounded-2xl border border-black/[0.08] bg-zinc-50 px-3.5 py-2.5 text-base text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-400 focus:outline-none dark:border-white/[0.08] dark:bg-zinc-900 dark:text-zinc-100 sm:text-sm"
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

      {/* Dock Inferior Fixo (mobile/tablet; no desktop fica apenas o botão flutuante de voz) */}
      <nav
        aria-label="Navegação principal"
        className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-black/[0.06] bg-white/85 backdrop-blur-2xl dark:border-white/[0.08] dark:bg-[#0e0e11]/85 lg:hidden"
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
                "touch-manipulation relative flex h-16 w-16 items-center justify-center rounded-full shadow-[0_12px_30px_rgba(14,165,233,0.32)] ring-4 ring-[#f5f5f7] transition-all dark:ring-[#09090b]",
                gravando
                  ? "bg-rose-500 text-white shadow-[0_12px_30px_rgba(244,63,94,0.4)]"
                  : "bg-gradient-to-br from-sky-500 via-blue-600 to-indigo-700 text-white hover:brightness-110"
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
              className="touch-manipulation mt-1 inline-flex items-center gap-1 text-[10px] font-medium text-zinc-400 transition hover:text-zinc-700 dark:hover:text-zinc-200"
              title="Alternar modo de voz (Áudio HD / Ao vivo) ou digitar"
            >
              <Keyboard className="h-2.5 w-2.5" />
              <span>
                {gravando
                  ? "Toque p/ concluir"
                  : modoCaptura === "hd"
                    ? "Voz HD · Digitar"
                    : "Ao vivo · Digitar"}
              </span>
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
      {/* Botão Flutuante de Voz no Desktop (canto inferior direito, estilo Apple Spotlight/Siri) */}
      <div className="fixed bottom-6 right-6 z-30 hidden items-center gap-2.5 lg:flex">
        <button
          type="button"
          onClick={() => setModoTextoRapido((v) => !v)}
          className="inline-flex items-center gap-2 rounded-full border border-black/[0.08] bg-white/90 px-4 py-2.5 text-xs font-medium text-zinc-700 shadow-lg backdrop-blur-xl transition hover:bg-white dark:border-white/[0.1] dark:bg-[#141418]/90 dark:text-zinc-200 dark:hover:bg-[#1b1b22]"
        >
          <Keyboard className="h-3.5 w-3.5 text-sky-500" />
          <span>Digitar comando</span>
        </button>

        <motion.button
          type="button"
          whileTap={{ scale: 0.94 }}
          onClick={() => {
            if (gravando) finalizarGravacao();
            else iniciarGravacao();
          }}
          disabled={processando}
          className={cn(
            "relative inline-flex items-center gap-2.5 rounded-full px-5 py-3.5 text-sm font-semibold text-white shadow-[0_14px_34px_rgba(14,165,233,0.35)] transition hover:brightness-110",
            gravando
              ? "bg-rose-500 shadow-[0_14px_34px_rgba(244,63,94,0.45)]"
              : "bg-gradient-to-br from-sky-500 via-blue-600 to-indigo-700"
          )}
        >
          {processando ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : gravando ? (
            <Square className="h-4 w-4 fill-current" />
          ) : (
            <Mic className="h-4 w-4" />
          )}
          <span>{gravando ? "Concluir gravação" : "Falar com GestorVoz"}</span>
        </motion.button>
      </div>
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
        "touch-manipulation relative flex flex-col items-center gap-0.5 rounded-2xl px-3 py-1.5 transition",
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
