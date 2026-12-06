import { describe, it, expect, vi } from "vitest";
import { createStubVoiceAdapter } from "../../../apps/web/lib/voice/stub-voice-adapter";
import { createXiaozhiAdapter } from "../../../apps/web/lib/voice/xiaozhi-adapter";
import { VoiceCredentialsMissingError } from "../../../apps/web/lib/voice/voice-port";
import { assertCanMutateAdvice } from "../../../apps/web/lib/cache/online";


describe("VoicePort", () => {
  it("stub emits partial then final; partial never submits", async () => {
    const submitTurn = vi.fn();
    const partials: string[] = [];
    let final = "";
    const voice = createStubVoiceAdapter({
      finalText: "最近睡眠浅",
      listenMs: 20,
    });
    await voice.startListening({
      onPartial: (t) => {
        partials.push(t);
        // partials must never call submitTurn
      },
      onFinal: (t) => {
        final = t;
        submitTurn(t);
      },
    });
    expect(partials.length).toBeGreaterThan(0);
    expect(final).toBe("最近睡眠浅");
    expect(submitTurn).toHaveBeenCalledTimes(1);
    expect(submitTurn).toHaveBeenCalledWith("最近睡眠浅");
  });

  it("abortTurn hits cancel API", async () => {
    const onCancelApi = vi.fn(async () => undefined);
    const voice = createStubVoiceAdapter({ listenMs: 5000, onCancelApi });
    const listen = voice.startListening({
      onFinal: () => undefined,
    });
    await voice.abortTurn();
    await listen;
    expect(onCancelApi).toHaveBeenCalled();
  });

  it("offline listen refuses commit", () => {
    expect(assertCanMutateAdvice({ online: false }).allowed).toBe(false);
  });

  it("xiaozhi without creds throws VoiceCredentialsMissingError", async () => {
    delete process.env.NEXT_PUBLIC_XIAOZHI_APP_ID;
    delete process.env.NEXT_PUBLIC_XIAOZHI_APP_SECRET;
    const xz = createXiaozhiAdapter();
    await expect(xz.startListening({ onFinal: () => undefined })).rejects.toBeInstanceOf(
      VoiceCredentialsMissingError,
    );
  });
});
