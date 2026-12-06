---
cursor:
  subagentId: "bc-dfe9ed85-57c6-5c47-b310-acf4467d9050"
---

# Plan review — Angle 3: Multi-tenant / local-cloud / 10-year seams

Plan: `plans/huqingyutang-voice-advisor.plan.md`  
Against: architecture §4–6 / L1–L5 / D5–D17, ADR 001, preferences, focus-b/c.

## 1. Multi-tenant fidelity

**Strong L3 / D5 / D5a match.** Global Constraints + Out of scope forbid TenantConfig CMS / second live brand. Task 2–3 ship `TenantPack` + `TenantConfigPort` with brand/tools/safety/limits/secretRef; Task 3 rejects unknown tenants; Task 5 isolates `(tenantId, sessionId)`; Task 8 requires `x-tenant-id` ≡ body `tenantId`; Task 9 keys IndexedDB by `tenantId`.

Gaps (hygiene, not CMS creep):
- Task 2 ports omit an explicit “reject cross-tenant catalog/session” acceptance on ProductToolsPort (Task 4 tools take `tenantId` but no isolation test).
- No Task step asserts secrets never reach client payloads (architecture §4.1).

## 2. Local/cloud bounds & sync fidelity

**Caps and SoT are faithful (D8, D9, D12, L5).** Task 5: append stream, server `seq`/`turnId`, `clientRequestId` idempotency, `listTurns(afterSeq)`. Task 8: SSE for active turn + `GET …?after_seq=` sync. Task 9: `CACHE_CAPS` = K=20 / M=40 / soft 25 MB / hard 40 MB / catalog 100 / TTL 24h; never persist audio/secrets/`tool_trace`; wipe on logout / tenant switch / `cacheSchemaVersion`; eviction order matches focus-b §2.3.

Gaps vs D10 / D11 / focus-b §5:
- **Single live voice writer** (D10) — absent from Tasks 10–12 (no “one device owns mic/TTS; peers read-only after commit”).
- **Offline = read-only** (D11) — not an explicit Task 9/10 step (no offline banner, disable PTT/send, allow cached history only).
- Task 5 todo mentions “wipe hooks” but wipe is correctly local (Task 9); cloud wipe/delete remains open (§11) — plan should not imply UserDataPort wipe in v1.

## 3. Named ports / 10-year seams gaps

| §6.2 port | Plan status |
|-----------|-------------|
| VoicePort | Present — Task 2 iface + Task 11 adapters |
| AgentRuntimePort | Present — Task 2 + Task 7 |
| ProductToolsPort | Present — Task 2 + Task 4 |
| CatalogPort | Present in File Map / Task 4 files; thin vs ProductToolsPort (OK for mock) |
| UserDataPort | Present — Task 2 + Task 5 |
| TenantConfigPort | Present — Task 2 + Task 3 |
| CommercePort | Present stub `isEnabled(): false` — Task 2; CTAs Task 10 |
| **ModelPort** | **Missing** — model is `TenantPack.model` + env key only; SDK may leak into AgentScope adapter (D14 / focus-c hard rule) |
| **ChannelPort** | **Missing** — Web speaks Interaction API directly; no stub for WeChat-second-consumer (D15 / §6.5 must-have is Interaction API; ChannelPort named but deferrable as thin stub) |
| InsightsPort | Correctly omitted (do not build) |

Domain ownership (D14): Task 2 hard-codes zero Xiaozhi/AgentScope/Next/MCP imports in `packages/domain` — good. Versioning `schemaVersion: 1` / ignore-unknown — present. Interaction event *spine* names (`user_message`, `product_presented`, …) are replaced by stream `InteractionEvent` types — acceptable for v1 if Out of scope notes insights export deferred.

## 4. KEEP/DROP fidelity

Global Constraints + Out of scope + Task 7 time-box match architecture §4.2 / D2: KEEP single ReAct + Toolkit + TenantPack + safety; DROP Runtime Engine / sandboxes / skills / Agent Team / OTel mesh / embedding voice in agent. Task 7 explicitly forbids silent harness expansion if TS spike blocks.

Gap: KEEP/DROP is narrative, not a **testable gate** in Task 7 or Task 12 (e.g. assert no sandbox/skills deps; `HQYT_RUNTIME` only `fake|agentscope`).

## 5. Concrete plan patches

1. **Task 2:** Add stub `ModelPort` (chat completion iface only) + optional no-op `ChannelPort` comment (“Web = direct Interaction client in v1”); keep InsightsPort out.
2. **Task 7:** Route LLM calls through ModelPort adapter; AgentScope adapter must not import provider SDK directly into domain.
3. **Task 4:** Add tenant isolation unit (wrong `tenantId` → empty/reject).
4. **Task 9/10:** Explicit offline UX — cached history read-only; disable PTT + new turns; no offline voice commits (D11).
5. **Task 10/11:** Document single live voice writer: one tab/session owns VoicePort; other clients use `pullTurns(after_seq)` only (D10 / L5).
6. **Task 5:** Clarify wipe is **local cache only**; drop “wipe hooks” wording from UserDataPort todo.
7. **Task 7/12:** KEEP/DROP acceptance — dependency allowlist / no sandbox|skills|team packages; escalate before Python sidecar.
8. **Self-review table:** Map D10, D11, ModelPort explicitly to task numbers.

## 6. Angle verdict: **approve-with-changes**

L3 hygiene, cloud SoT + caps, append/`clientRequestId`/`after_seq` (L5), domain ownership, Commerce stub, and KEEP/DROP intent are solid. Blockers for pure approve: missing **ModelPort** seam, untested offline/single-writer behaviors (D10/D11), and KEEP/DROP not gated in acceptance. Apply patches in §5 before execution; no architecture re-lock needed.
