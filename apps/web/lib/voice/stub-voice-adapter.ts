import type { VoicePort, VoiceListenOpts } from "./voice-port";

/**
 * Demo-complete stub VoicePort.
 * Simulates listen → partials (UI only) → final transcript.
 * Never submits partials to Interaction API — caller uses onFinal only.
 */
export function createStubVoiceAdapter(opts?: {
  finalText?: string;
  listenMs?: number;
  onCancelApi?: () => Promise<void>;
}): VoicePort {
  let listenTimer: ReturnType<typeof setTimeout> | null = null;
  let listenResolve: (() => void) | null = null;
  let speaking = false;
  let speakReject: ((e: Error) => void) | null = null;
  let speakTimer: ReturnType<typeof setTimeout> | null = null;
  let aborted = false;

  return {
    async startListening(listen: VoiceListenOpts) {
      aborted = false;
      listen.onPartial?.("最近…");
      await new Promise<void>((resolve) => {
        listenResolve = resolve;
        listenTimer = setTimeout(() => {
          listenTimer = null;
          listenResolve = null;
          if (!aborted) {
            listen.onFinal(
              opts?.finalText ?? "最近睡眠浅，有什么调理方向？",
            );
          }
          resolve();
        }, opts?.listenMs ?? 600);
      });
    },

    async stopListening() {
      if (listenTimer) {
        clearTimeout(listenTimer);
        listenTimer = null;
      }
      if (listenResolve) {
        listenResolve();
        listenResolve = null;
      }
    },

    async speak(text: string) {
      speaking = true;
      await new Promise<void>((resolve, reject) => {
        speakReject = reject;
        speakTimer = setTimeout(() => {
          speaking = false;
          speakReject = null;
          speakTimer = null;
          resolve();
        }, Math.min(800, 40 + text.length * 8));
      });
    },

    async cancelSpeech() {
      if (speakTimer) {
        clearTimeout(speakTimer);
        speakTimer = null;
      }
      if (speaking && speakReject) {
        speakReject(new Error("speech_cancelled"));
        speakReject = null;
        speaking = false;
      }
    },

    async abortTurn() {
      aborted = true;
      await this.stopListening();
      await this.cancelSpeech();
      await opts?.onCancelApi?.();
    },
  };
}
