---
cursor:
  subagentId: "bc-c1000f2c-b4a2-544a-b4e9-e8e1606ef83b"
---

# Plan review — Angle 1: Spec / architecture / UI alignment & scope

**Plan:** `plans/huqingyutang-voice-advisor.plan.md`  
**Baseline:** product design, architecture (L1–L5, D1–D17), ADR 001, Guochao Now UI, preferences  
**Verdict:** **approve-with-changes**

## 1. Alignment strengths

- Topology matches architecture §3 / D1–D2: Next channel shell ↔ Advisor API (AgentScope in-proc) ↔ ProductToolsPort; Xiaozhi client-only (D6).
- Locked L1–L5 covered: Task 7 (TS spike), Task 11 (final transcript / L2), Task 3 (TenantPack hygiene / L3), Task 4 (in-process + optional MCP / L4), Tasks 5+8 (`after_seq` / L5).
- KEEP/DROP gate echoed in Global Constraints; Out of scope lists harness, CMS, CRDT, payment, WeChat, profiles/OEM.
- Cloud SoT + caps K=20/M=40/25–40MB/catalog TTL/0 audio (D8, D12); `clientRequestId` idempotency (D9); wipe on logout/tenant/`cacheSchemaVersion` (Task 9).
- Three tools + 15–30 SKU mock; safety pre/post (D7); disabled CommercePort CTAs (D16); domain ownership / named ports in Task 2; tests under `tests/` only.
- Evolve Guochao Now mock in place (UI §11 / preferences guochao lean); microcopy samples partially cited in Task 10.

## 2. Missing scope vs approved docs (must-have)

- **D11 offline:** no task states “cached history read-only offline; no offline advice commits / no voice blob queue.”
- **D10 single live voice writer:** not called out (even as v1 non-goal / no multi-writer UI).
- **Architecture §7 observability:** structured logs + turn ids absent from Tasks 7–8.
- **UI Motions M1–M3** (Enter / PTT Pulse / advice stagger): Task 10 visual check omits them.
- **UI §10 support line** 「国潮新声，戒欺问养——说清楚，再听建议。」 not in Task 10 microcopy list.
- **UI home budget / brand test:** Task 10 does not require verifying wordmark hero, one 戒欺 seal, one L-frame/`余` watermark, lacquer PTT, lacquer-bar product rows, jade suitable chips (mock preserve is assumed, not checked).
- **ModelPort** (architecture §6.2 #3): model config lives only inside TenantPack + AgentScope adapter; no thin port seam (lower priority than D11/UI).

## 3. Extra / out-of-scope creep

- No material harness/CMS/CRDT/payment creep.
- MCP swap integration test (Task 4) is **in bounds** for L4, not creep—keep as toggle-off-by-default.
- FakeRuntime + SSE active-turn stream are consistent with §4.3 / Global Constraints (L5 is multi-device catch-up, not forbidding turn SSE).
- Branch name `-7c26` in Task 1 is agent-ops noise, not product scope.

## 4. Spec wording conflicts

| Conflict | Product / older wording | Architecture / plan |
|----------|-------------------------|---------------------|
| Tool transport | Design §6 diagram + §9 + **§10.2**: lookup “only through CLI/MCP” | **L4 / D4**: in-process hot path; MCP optional |
| Catalog path | Design §6: MCP ↔ CLI primary | Plan Task 4 + architecture §3: in-process → JSON; CLI/MCP wrapper |

Plan Task 12 softens §10.2 to “via tools; catalog swappable” but does not explicitly **supersede** product acceptance with L4. ADR/architecture win as baseline—plan must say so.

Minor: Interaction stream events (`assistant_text` / `product_cards` / …) match architecture §4.3; durable spine names in §6.1 (`product_presented`, `cta_shown`) deferred with InsightsPort—OK if noted.

## 5. UI fidelity gaps

- Tokens (ink/lacquer/stone, Noto Serif SC + IBM Plex Sans SC, ban list) in Global Constraints—good; Task 10 check is one line, no CSS-var / motif / motion checklist.
- CTAs: plan’s 「加入清单 / 再次回购 · 即将开放」 match UI disabled commerce; product English “Add to list / Repurchase” is fine as Chinese localization.
- Brand-first first viewport and M1–M3 risk regressing when deleting `mock-advice` and splitting components—needs explicit non-regression steps.
- Preferences “国潮当代, not pharmacy costume” aligned in constraints; no regression assertion against cream-terracotta / purple-AI.

## 6. Concrete plan patches

1. **Global Constraints / Self-review:** Add bullet: “Product §10.2 / §6 CLI-MCP wording **overridden by L4/D4** — in-process default; MCP proves swap only.”
2. **Task 9 or 10:** Add offline invariant step (D11): projection read-only when offline; refuse `submitTurn` without network; never queue mic/TTS blobs.
3. **Task 10 Steps:** Expand fidelity checklist — home budget (戒欺, 胡庆余堂, hero+support microcopy including support line, PTT); advice rows (lacquer bar, jade chips, disclaimer); motions **M1/M2/M3**; dual brand/guochao tests; no purple/cream/broadsheet/dark-neon.
4. **Task 8:** Add structured log fields (`tenantId`, `sessionId`, `turnId`, `clientRequestId`) — architecture §7 minimum.
5. **Task 2 (optional thin):** Stub `ModelPort` interface (provider/modelName/secretRef) even if one adapter.
6. **Task 12 acceptance table:** Map §10.2 → “ProductToolsPort (in-process; MCP toggle)” citing L4; add UI motion + microcopy row.
7. **Out of scope:** Explicitly list D10 multi-writer / multi-device live voice (read catch-up only).

## 7. Angle verdict

**approve-with-changes** — core L1–L5 / D1–D16 / Approach A / TenantPack / cache / ports / Guochao preserve are solid; patch product§10.2 vs L4, offline D11, Task 10 UI fidelity (microcopy + M1–M3), and light observability before execution.
