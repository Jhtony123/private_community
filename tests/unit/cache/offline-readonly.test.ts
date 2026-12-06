import { describe, it, expect } from "vitest";
import {
  assertCanMutateAdvice,
  enqueueAudioBlob,
} from "../../../apps/web/lib/cache/online";

describe("D11 offline read-only", () => {
  it("blocks mutate when offline", () => {
    expect(assertCanMutateAdvice({ online: false })).toEqual({
      allowed: false,
      reason: "offline_readonly",
    });
    expect(assertCanMutateAdvice({ online: true })).toEqual({ allowed: true });
  });

  it("never enqueues audio blobs", () => {
    expect(() => enqueueAudioBlob(new Uint8Array([1]))).toThrow(
      /audio_blob_queue_forbidden/,
    );
  });
});
