export type OfflineGate = {
  isOnline(): boolean;
};

export function createOfflineGate(
  probe: () => boolean = () =>
    typeof navigator !== "undefined" ? navigator.onLine : true,
): OfflineGate {
  return { isOnline: probe };
}

export function assertCanMutateAdvice(input: {
  online: boolean;
}): { allowed: true } | { allowed: false; reason: "offline_readonly" } {
  if (!input.online) {
    return { allowed: false, reason: "offline_readonly" };
  }
  return { allowed: true };
}

/** D11: never enqueue mic/TTS blobs for later upload. */
export function enqueueAudioBlob(_blob: unknown): never {
  throw new Error("audio_blob_queue_forbidden");
}
