import {
  VoiceCredentialsMissingError,
  type VoicePort,
} from "./voice-port";

/**
 * Xiaozhi adapter skeleton — credential best-effort.
 * Partials never call submitTurn; only onFinal does (caller).
 */
export function createXiaozhiAdapter(): VoicePort {
  const appId = process.env.NEXT_PUBLIC_XIAOZHI_APP_ID;
  const secret = process.env.NEXT_PUBLIC_XIAOZHI_APP_SECRET;

  function requireCreds() {
    if (!appId || !secret) {
      throw new VoiceCredentialsMissingError();
    }
  }

  return {
    async startListening() {
      requireCreds();
      throw new Error("Xiaozhi live ASR not wired in this environment");
    },
    async stopListening() {
      requireCreds();
    },
    async speak() {
      requireCreds();
    },
    async cancelSpeech() {
      requireCreds();
    },
    async abortTurn() {
      requireCreds();
    },
  };
}
