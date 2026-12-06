import type { AgentRuntimePort } from "@hqyt/domain";

/**
 * AgentScope adapter — only usable if Task 2b spike passed and HQYT_RUNTIME=agentscope.
 * Until then, constructing this throws so CI stays on FakeRuntime.
 */
export function createAgentScopeRuntime(): AgentRuntimePort {
  throw new Error(
    "AgentScope runtime unavailable — spike blocked or HQYT_RUNTIME=fake. Use createFakeRuntime().",
  );
}
