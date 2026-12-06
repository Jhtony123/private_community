export type VoiceListenOpts = {
  onPartial?: (text: string) => void;
  onFinal: (text: string) => void;
};

export interface VoicePort {
  startListening(opts: VoiceListenOpts): Promise<void>;
  stopListening(): Promise<void>;
  speak(text: string): Promise<void>;
  cancelSpeech(): Promise<void>;
  abortTurn(): Promise<void>;
}

export class VoiceCredentialsMissingError extends Error {
  constructor(message = "Xiaozhi credentials missing") {
    super(message);
    this.name = "VoiceCredentialsMissingError";
  }
}
