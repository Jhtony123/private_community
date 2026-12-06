# Implementation Plan Review — Huqingyutang Voice Advisor v1

**Date:** 2026-12-06 (Asia/Shanghai)  
**Plan:** [`../../plans/huqingyutang-voice-advisor.plan.md`](../../plans/huqingyutang-voice-advisor.plan.md)  
**Baseline:** product design spec · architecture (L1–L5, D1–D17) · ADR 001 · Guochao Now UI · preferences  
**Review group:** Implementation Plan Review (angles 1–3)  
**Verdict:** **approve-with-changes**

Do **not** start coding until the blocking patches below are folded into the plan (or explicitly waived by the user). No architecture re-lock is required.

---

## Executive summary

The plan is a faithful Superpowers-style breakdown of Approach A + Advisor Runtime Slice. It correctly encodes L1–L5, Cloud SoT + cache caps, TenantPack hygiene, three MCP-shaped tools (in-process hot path), FakeRuntime/Voice stub for keyless demo, Guochao Now preserve, and `tests/`-only TDD. Gaps are plan hygiene and acceptance completeness—not wrong topology. Patch before execute: supersede product §10.2 with **L4**, pull an **early AgentScope spike**, prove **stub-voice e2e**, and spell **offline read-only (D11)** / UI non-regression.

---

## What already aligns

| Area | Evidence in plan |
|------|------------------|
| Topology D1–D2 | Next shell ↔ Advisor API ↔ ProductToolsPort; Xiaozhi client-only |
| L1–L5 | Tasks 7 / 11 / 3 / 4 / 5+8 |
| KEEP/DROP | Global Constraints + Out of scope; Task 7 forbids silent harness expand |
| Cloud SoT + caps D8/D12 | Tasks 5, 9 — K=20/M=40/25–40MB/catalog TTL/0 audio |
| Append + idempotency D9 / L5 | `clientRequestId`, `after_seq`, SSE for active turn |
| Safety D7 | Task 6 pre/post; disclaimer always |
| Commerce D16 | Disabled CTAs + `CommercePort.isEnabled(): false` |
| Domain ownership D14 | Task 2 zero vendor imports in `@hqyt/domain` |
| Guochao Now | Evolve mock in place; ink/lacquer/stone + font bans in constraints |
| TDD / `tests/` only | Fail→pass→commit on nearly all tasks; FakeRuntime for CI |

Worker angle notes (internal):  
[`../../internal/plan-review-angle1-spec-ui-scope.md`](../../internal/plan-review-angle1-spec-ui-scope.md) ·  
[`../../internal/huqingyutang-plan-review-angle-2-sequencing.md`](../../internal/huqingyutang-plan-review-angle-2-sequencing.md) ·  
[`../../internal/plan-review-angle3-multi-tenant-seams.md`](../../internal/plan-review-angle3-multi-tenant-seams.md)

---

## Blocking issues

Must fix in the plan text before implementation starts.

### B1. Product §10.2 “CLI/MCP only” vs locked L4

Product design §6 / §9 / **§10.2** still say product lookup goes only through CLI/MCP. Architecture **L4/D4** (and the plan’s Task 4) correctly use **in-process hot path** with MCP as optional toggle. Task 12 softens the acceptance table but never states that **L4 supersedes** product §10.2. Implementers (or reviewers) can wrongly treat MCP/CLI as the demo critical path.

### B2. AgentScope TS spike too late (L1 risk)

Architecture §3 / §13: time-box TS maturity **early**. Spike is buried in Task 7 after Tasks 1–6. FakeRuntime protects the demo spine, but discovering Toolkit/stream blockers late forces path-dependent rework. Need an early thin spike (≤ half-day) with hard kill criteria + escalate-to-Python note—without blocking FakeRuntime / API work.

### B3. Stub-voice e2e missing (acceptance §10.1)

Task 11 ships a demo-complete Voice stub; Task 12 acceptance maps voice → stub, but Step 1 e2e only covers text + refuse + `after_seq`. Without a stub-final → cards + disclaimer path, voice acceptance is paper-only. Xiaozhi remains credential-gated best-effort.

### B4. Offline read-only (D11) absent

Architecture D11: network required for advice; cached history read-only offline; no offline voice commits / blob queues. No Task 9/10/12 step states or tests this invariant.

---

## Non-blocking suggestions

| ID | Suggestion | Why |
|----|------------|-----|
| N1 | Stub **ModelPort** in Task 2; route LLM via adapter in Task 7 | Architecture §6.2 #3; reduces SDK leak into runtime adapter |
| N2 | Document **single live voice writer** (D10): one tab owns VoicePort; peers `pullTurns` only | Multi-device lag OK; avoid dual-mic ambiguity |
| N3 | Expand Task 10 UI checklist: home budget, support microcopy, **M1–M3**, jade chips, ban-list regression | Guochao non-regression when cutting `mock-advice` |
| N4 | Task 10: explicit FAIL/PASS + `aria-disabled` CTA assert (don’t wait only for T12) | Product §10.4 |
| N5 | Task 11: assert `onPartial` never calls `submitTurn`; barge-in hits `POST …/cancel` | L2 + Task 8 cancel route |
| N6 | Task 4: ProductToolsPort wrong-tenant → empty/reject | Fake multi-tenancy risk |
| N7 | Task 8: structured logs (`tenantId`, `sessionId`, `turnId`, `clientRequestId`) | Architecture §7 minimum |
| N8 | Task 1: `vitest.config.ts` + `@hqyt/*` aliases; `.env.example` earlier than T12 | Avoid false-fail / secret hygiene |
| N9 | Task 5: clarify wipe is **local cache only** (drop “wipe hooks” on UserDataPort todo) | Cloud delete still open (§11) |
| N10 | Task 7/12 KEEP/DROP gate: no sandbox/skills/team deps; pin `@agentscope-ai/agentscope` | Reviewable harness guard |
| N11 | Optional thin ChannelPort comment (“Web = direct Interaction client”) | D15 foreshadow without CMS |
| N12 | T3 vs T4: pack `locator` validated at tool create, or ship empty JSON stub in T3 | Avoid broken intermediate state |

---

## Concrete patch list (edit the plan)

Apply in order; then re-check Self-review table.

1. **Global Constraints + Self-review**  
   Add: “Product design §10.2 / §6 CLI–MCP wording is **overridden by L4/D4** — in-process default; MCP/CLI prove swap only.”  
   Map D10, D11, ModelPort (if stubbed) to task numbers.

2. **New Task 2b (or pull T7 Steps 4–5 forward)** — “AgentScope TS spike (time-box ≤ half day)”  
   - Add dep (pin version), register one Toolkit tool, stream one event.  
   - On fail: write `docs/guides/agentscope-spike.md`, escalate Python; **do not** block FakeRuntime / Tasks 5–8.  
   - Kill criteria checklist: cannot register Toolkit tools **or** cannot stream events → stop.

3. **Task 7**  
   - Split: FakeRuntime + tests first; agentscope adapter second.  
   - Remove “Consumes: safety filters” (safety belongs in Task 8 pipeline).  
   - Default `HQYT_RUNTIME=fake` in CI; agentscope only when model key present.  
   - Optional: LLM calls via ModelPort adapter.

4. **Task 9 and/or 10** — D11 offline invariant  
   - Projection read-only when offline; disable PTT / `submitTurn`; never queue mic/TTS blobs.  
   - Unit or client test for “refuse submit offline.”

5. **Task 10**  
   - Explicit FAIL → implement → PASS for interaction-client + CTA `aria-disabled`.  
   - Fidelity checklist: 戒欺 + 胡庆余堂 hero + support line 「国潮新声…」 + PTT; advice lacquer-bar rows + jade chips + disclaimer; motions **M1/M2/M3**; no purple / cream-terracotta / broadsheet / dark-neon.

6. **Task 11**  
   - Test: partials never hit Interaction API.  
   - Barge-in → `cancelSpeech` + `abortTurn` + `POST /v1/sessions/:id/cancel`.  
   - Demo gate = **stub-complete**; Xiaozhi skeleton throws `VoiceCredentialsMissingError` without creds.

7. **Task 12**  
   - E2e Step 1: add stub-voice path (simulated final → cards + disclaimer).  
   - Acceptance §10.2 row → “ProductToolsPort (in-process; MCP toggle)” citing L4.  
   - CI: `HQYT_RUNTIME=fake pnpm test`; demo guide states stub + fake as default.  
   - Optional KEEP/DROP assert / dependency allowlist note.

8. **Out of scope**  
   - Explicit: multi-device **live** multi-writer voice (D10) — catch-up read only.  
   - Insights export / durable spine event names deferred.

9. **Task 2 (recommended with N1)**  
   - Add thin `ModelPort` interface; keep InsightsPort out; optional ChannelPort comment.

10. **Task 1 / 4 / 5 hygiene**  
    - Vitest config + aliases; empty catalog stub or T3 locator note; UserDataPort todo = no cloud wipe.

---

## Angle roll-up

| Angle | Focus | Verdict |
|-------|--------|---------|
| 1 | Spec / architecture / UI / scope | approve-with-changes |
| 2 | Sequencing / TDD / AgentScope & Xiaozhi risk | approve-with-changes |
| 3 | Multi-tenant / local-cloud / 10-year seams | approve-with-changes |

**Overall:** **approve-with-changes**

---

## Recommendation to parent / user

1. Fold **B1–B4** (and preferably N1–N5) into `plans/huqingyutang-voice-advisor.plan.md`.  
2. Re-show the patched plan (or a short diff) for user OK.  
3. Then execute via subagent-driven development (plan’s recommended option)—**no code until patches land**.

No PR opened (review-only mission).
