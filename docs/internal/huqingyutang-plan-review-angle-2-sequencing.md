---
cursor:
  subagentId: "bc-1503f855-f4dd-5426-8670-17de28243695"
---

# Angle 2 review: sequencing, TDD/`tests/`, AgentScope & Xiaozhi risk

Plan: `plans/huqingyutang-voice-advisor.plan.md`  
Anchors: product design, architecture L1–L5, preferences (AgentScope-light).

## 1. Sequencing assessment

**Mostly sound:** T2 domain → T3 TenantPack / T4 catalog / T5 UserData / T6 safety → T7 runtime → T8 API → T9 cache → T10 UI → T11 VoicePort → T12 e2e. Ports before adapters; FakeRuntime before Interaction; stub voice after text wire.

**Reorder / split needs:**

| Issue | Why |
|-------|-----|
| **AgentScope spike (T7) too late** | Arch §3/§13: time-box TS maturity **early**. Discovering Toolkit/stream blockers after T1–T6 wastes path-dependent work. |
| T3 pack `locator` points at catalog file from T4 | Loader need not require file at T3; document “path validated at tool create (T4)” or add empty placeholder JSON in T3. |
| T9 ‖ T8 | Cache pure logic need not wait on API; optional parallel after T2. |
| T7 “Consumes safety filters” vs T8 pipeline | Safety applied in T8 (`preFilter` → runtime → `postFilter`). Drop safety as T7 consume; keep FakeRuntime tool-grounded only. |

**Recommended:** After T2 (or after T4 tools exist), insert a **thin spike task** (or pull T7 Steps 4–5 forward) with kill criteria before T5–T6 deepen. Keep FakeRuntime + API path as the demo spine regardless.

## 2. TDD / test-location compliance

**Good:** Every task names paths under `tests/` only (`unit/`, `integration/`, `e2e/`); fail→implement→pass→commit on T1–T9/T11; FakeRuntime for CI without keys; `.gitignore` for `tests/temp/`, `tests/_scratch/`; no app-local `__tests__`.

**Gaps:**

- **T10:** Missing explicit FAIL/PASS run steps; Step 4 is visual-only. Disabled CTA acceptance (§10.4) deferred to T12 — add a `tests/unit/web/` (or e2e) assertion in T10.
- **T12 Step 1:** e2e lists text + refuse + `after_seq` but **omits stub-voice → final transcript → cards** though acceptance table maps voice to stub.
- **T7:** Real `agentscope` path has no failing test (manual smoke only) — OK if `HQYT_RUNTIME=fake` is CI default; state that explicitly.
- **T11:** Stub final-only + cancel tested; add assertion that **partials never** call Interaction / `submitTurn`.
- **T1:** Root `vitest` + `@hqyt/*` aliases not in File Map — add `vitest.config.ts` (and workspace path mapping) or T2 imports fail for wrong reason.

## 3. AgentScope spike risk & mitigation

| Strength | Gap |
|----------|-----|
| `AgentRuntimePort` + FakeRuntime; `HQYT_RUNTIME=agentscope\|fake`; default fake without key | Spike buried in T7 after six tasks |
| “Half day”; escalate Python; no silent harness expand | Kill criteria soft (“cannot register Toolkit / stream”); no pinned `@agentscope-ai/agentscope` version; no written escalate artifact |
| Fake path = demo/CI complete without LLM | Real ReAct quality untested in suite — acceptable for v1 if documented |

**Adequacy:** Mitigation for **demo/CI** is strong; mitigation for **L1 TS feasibility** is weak until spike moves earlier with hard stop + decision note.

## 4. Xiaozhi stub risk & mitigation

| Strength | Gap |
|----------|-----|
| Open dep acknowledged; stub default; `VoiceCredentialsMissingError` | T12 e2e doesn’t exercise stub PTT path |
| Final-only into API; feature flag; docs env vars | “Skeleton” Xiaozhi may look complete when flag flipped — demo gate must be **stub-complete**, Xiaozhi best-effort |
| Barge-in cancelSpeech + abortTurn | T11 Step 4 should require hitting T8 `POST …/cancel` |

**Adequacy:** Stub-as-demo-complete matches hard rule **if** T12 proves stub voice end-to-end; otherwise voice acceptance is paper-only.

## 5. Other execution risks

- **Clone/auth:** T1 Origin fallback to scaffold + `@76ecdf9` — adequate; verify mock tree still reachable.
- **Secrets:** `.env*` gitignored; model key via TenantPack `secretRef`; never client — good. Add `.env.example` in T1 or T7, not only T12.
- **CI without model keys:** Fake default OK; plan never adds CI workflow — add `HQYT_RUNTIME=fake pnpm test` to T12 / README.
- **MCP stdio flake:** T4 skip-when-off — keep; don’t block demo on MCP.
- **desktop-agent gitee auth:** out of band; plan correctly doesn’t depend on it.
- **Relative test imports** into `apps/` — brittle; prefer package exports later (non-blocking).

## 6. Concrete plan patches

1. **New Task 2b (or T7 early):** “AgentScope TS spike (≤4h)” — add dep, Toolkit register one tool, stream one event; on fail write `docs/guides/agentscope-spike.md` + escalate Python; **do not** block FakeRuntime/T5–T8.
2. **T7:** Split commit: FakeRuntime+tests first; agentscope adapter second; pin package version; kill criteria checklist; remove “Consumes: safety filters.”
3. **T1:** Add `vitest.config.ts` + `@hqyt/domain`/`@hqyt/catalog` aliases; mention in Files.
4. **T3:** Note locator existence checked at T4 tool factory; or ship empty `huqingyutang-products.v1.json` stub.
5. **T10:** Insert FAIL/PASS steps; test disabled CTA selectors/`aria-disabled`.
6. **T11 Step 1:** Assert no `submitTurn` on `onPartial`; Step 4: barge-in → `/cancel`.
7. **T12 Step 1:** Add stub-voice e2e (simulated final → cards + disclaimer); Step 3: CI = `HQYT_RUNTIME=fake`.
8. **T12 / Global:** Demo acceptance gate = stub voice + fake runtime; Xiaozhi/agentscope optional when secrets present.

## 7. Angle verdict

**approve-with-changes**

Solid TDD shape and `tests/`-only discipline; FakeRuntime + Voice stub correctly protect demo without keys/creds. Blockers for clean approval: **early AgentScope spike**, **stub-voice in T12 e2e**, and **T10 TDD/CTA test hardening**.
