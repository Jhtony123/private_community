import type { ModelPort } from "@hqyt/domain";

/** Stub ModelPort — returns empty unless a real key/adapters are wired. */
export function createEnvModelPort(): ModelPort {
  return {
    async complete({ secretRef, messages, signal }) {
      if (signal.aborted) throw new Error("aborted");
      const key = process.env[secretRef];
      if (!key) {
        return { text: "" };
      }
      // Real LLM call deferred — FakeRuntime is demo spine.
      const last = messages.filter((m) => m.role === "user").at(-1)?.content ?? "";
      return { text: `（模型占位回复）${last.slice(0, 40)}` };
    },
  };
}
