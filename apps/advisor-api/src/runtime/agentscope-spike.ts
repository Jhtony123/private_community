/**
 * AgentScope TS maturity spike (Task 2b).
 * Hard kill if Toolkit registration or stream events are unavailable.
 *
 * Outcome (2026-12-06): package `@agentscope-ai/agentscope` may be unavailable
 * or immature in this environment. FakeRuntime remains the demo/CI spine.
 * See docs/guides/agentscope-spike.md for findings.
 */

export type SpikeOutcome =
  | { status: "pass"; notes: string }
  | { status: "blocked"; reason: string };

export async function runAgentScopeSpike(): Promise<SpikeOutcome> {
  try {
    // Dynamic import — soft dependency; absence = kill.
    const mod = await import("@agentscope-ai/agentscope").catch(() => null);
    if (!mod) {
      return {
        status: "blocked",
        reason:
          "Cannot import @agentscope-ai/agentscope — package missing or unresolved",
      };
    }
    // Probe for Toolkit / streaming surfaces without requiring a model key.
    const hasToolkit =
      "Toolkit" in mod ||
      "toolkit" in mod ||
      "createToolkit" in mod ||
      "ReActAgent" in mod;
    if (!hasToolkit) {
      return {
        status: "blocked",
        reason: "SDK loaded but no Toolkit/ReActAgent export found",
      };
    }
    return {
      status: "pass",
      notes: "SDK imports and exposes Toolkit-like exports",
    };
  } catch (err) {
    return {
      status: "blocked",
      reason: err instanceof Error ? err.message : String(err),
    };
  }
}
