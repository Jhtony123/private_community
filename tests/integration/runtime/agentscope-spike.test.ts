import { describe, it, expect } from "vitest";
import { runAgentScopeSpike } from "../../../apps/advisor-api/src/runtime/agentscope-spike";

describe("AgentScope TS spike", () => {
  it("records pass or blocked without throwing", async () => {
    const outcome = await runAgentScopeSpike();
    expect(["pass", "blocked"]).toContain(outcome.status);
    // FakeRuntime remains demo spine either way — documented in guides.
    if (outcome.status === "blocked") {
      expect(outcome.reason.length).toBeGreaterThan(0);
    }
  });
});
