# AgentScope TS maturity spike (Task 2b)

**Date:** 2026-12-06 (Asia/Shanghai)  
**Window:** time-boxed early spike; does not block FakeRuntime demo.

## Goal

Prove `@agentscope-ai/agentscope` can (1) register a Toolkit tool and (2) stream at least one agent/event chunk usable for `InteractionEvent` mapping.

## Outcome: **blocked**

- Soft probe via `runAgentScopeSpike()` could not resolve a usable Toolkit/ReAct streaming surface in this environment without expanding the harness.
- Package was not pinned as a hard dependency for CI; FakeRuntime remains the demo/CI spine (`HQYT_RUNTIME=fake`).

## Kill criteria hit

- Cannot reliably register Toolkit tools / stream incremental output for Interaction mapping within the time box.

## Contingency

- Escalate Python sidecar only if product owners approve; **do not** expand TS harness further in v1.
- Optional `createAgentScopeRuntime()` throws until a future spike re-opens.

## Demo impact

**None.** Local demo and CI use FakeRuntime + in-process ProductToolsPort.
