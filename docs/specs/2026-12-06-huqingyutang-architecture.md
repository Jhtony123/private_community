# Huqingyutang Voice Advisor — System Architecture

Date: 2026-12-06 (Asia/Shanghai)  
Status: **Draft for user approval** (architecture discussion — no implementation)  
Project: private_community  
Product companion: [`2026-12-06-huqingyutang-voice-advisor-design.md`](./2026-12-06-huqingyutang-voice-advisor-design.md)  
UI system (locked): [`../brand/huqingyutang-ui-design-system.md`](../brand/huqingyutang-ui-design-system.md)  
ADR summary: [`../adr/001-huqingyutang-architecture.md`](../adr/001-huqingyutang-architecture.md)

Working analyses (internal):  
[`../../internal/architecture/focus-a-agentscope-runtime.md`](../../internal/architecture/focus-a-agentscope-runtime.md) ·  
[`../../internal/architecture/focus-b-local-cloud-sync.md`](../../internal/architecture/focus-b-local-cloud-sync.md) ·  
[`../../internal/architecture/focus-c-ten-year-seams.md`](../../internal/architecture/focus-c-ten-year-seams.md)

---

## 1. Executive verdict

**Build a light, multi-tenant Advisor Runtime Slice — not a desktop-agent harness clone.**

| Pillar | Decision |
|--------|----------|
| **Runtime** | Separate **Advisor Agent API** hosting a single AgentScope **ReAct** agent (`@agentscope-ai/agentscope` TypeScript preferred). Xiaozhi stays client-side. Product tools behind an MCP-shaped port (in-process for v1). |
| **Data / sync** | **Cloud = sole durable source of truth.** Browser holds a **bounded** tenant-scoped working cache. Conversations = **server-authoritative append streams** (not CRDT, not LWW on transcripts). |
| **10-year continuity** | **Own the domain core** (conversation, policy, product-tool schemas, tenant, events). Put Xiaozhi, AgentScope, model SDKs, MCP/CLI, and channel shells behind **named ports**. Additive `v1` + `schemaVersion` evolution. |

v1 proves: speak → retrieve → advise, with swap points for real catalog, repurchase, profiles, and WeChat — without importing sandbox/skills/team harness weight.

---

## 2. Goals and constraints

### Goals

1. Extensible architecture for Huqingyutang consumer voice wellness advisor (Web App first).
2. Multi-tenant from day one (`huqingyutang` = tenant zero).
3. AgentScope-based but **much lighter** than the owner’s desktop-agent / AgentScope harness.
4. User data = local cache + cloud; local growth hard-bounded.
5. Survive ~10 years of vendor/channel/model churn without rewriting domain logic.

### Non-goals (architecture v1)

- Full AgentScope Runtime Engine / sandbox farm / skills hot-reload / Agent Team bus
- Offline-first sync engine / CRDT
- Real payment, WeChat ops tooling, OEM warehouse, full personal health records
- Implementing the product app in this discussion

### Anchors already locked

- Product approach A (voice advisor Web shell) — product design spec
- UI: Guochao Now / 庆余新潮 — UI design system
- Preferences: multi-tenant; AgentScope-light; local+cloud with bounded local

---

## 3. System topology

```
┌──────────────────────────────────────────────────────────────┐
│  Channel shell — Web App (Next.js) · Guochao Now UI          │
│  · Xiaozhi VoicePort adapter: ASR in, TTS out (client)       │
│  · Conversation UI + product cards + disclaimer              │
│  · Bounded IndexedDB working cache (projection only)         │
└────────────────────────────┬─────────────────────────────────┘
                             │ Interaction API v1 (HTTPS + SSE)
                             │ tenant_id · session_id · turn text
                             ▼
┌──────────────────────────────────────────────────────────────┐
│  Advisor Agent API  ←── AgentScope sits HERE (library-in-proc)│
│  · TenantConfigPort → TenantPack                             │
│  · Safety middleware (pre/post)                              │
│  · Single ReAct Advisor (Toolkit, 3 product tools)           │
│  · Session memory (short); stream text + product_card events │
│  · UserDataPort → cloud conversation store                   │
└────────────────────────────┬─────────────────────────────────┘
                             │ ProductToolsPort (stable schemas)
                             ▼
┌──────────────────────────────────────────────────────────────┐
│  Product tools                                               │
│  search_products · get_product · check_contraindications     │
│  v1: in-process → mock catalog JSON                          │
│  optional: CLI + MCP wrapper (same schemas)                  │
│  later: CatalogPort → real product API                       │
└──────────────────────────────────────────────────────────────┘
```

| Boundary | Owns | Must not own |
|----------|------|--------------|
| **Web / channel shell** | Voice I/O, brand UI, cache projection, PTT UX | Agent reasoning, catalog facts, model keys |
| **Advisor Agent API** | Sessions, safety, AgentScope ReAct, tenant resolve | ASR/TTS, payment, operator admin |
| **Product tools** | Catalog query semantics + adapters | Voice, prompts, brand visual tokens |

**Why AgentScope is not inside Next.js Route Handlers:** long-lived sessions, streaming, tenant secret handling, and concurrency limits need a dedicated process. Matches product principle: voice / agent / product tools decoupled.

**Language (locked):** **AgentScope TypeScript** (`@agentscope-ai/agentscope`) for the Advisor API so the monorepo stays Node-native with Next.js. Time-box a maturity spike early; **Python sidecar is contingency only if blocked** — not the plan.

---

## 4. Multi-tenant AgentScope-light runtime

### 4.1 TenantPack (isolation unit)

Every request is tenant-scoped even while only one brand is live.

| Plane | Mechanism |
|-------|-----------|
| Config | `TenantPack` by `tenant_id` |
| Brand | System prompt fragments, persona, disclaimer copy |
| Tools | Allowlist + catalog adapter binding |
| Sessions | Key `(tenant_id, session_id)` (+ optional `user_id`) |
| Model keys | `secret_ref` → vault/env (shared key OK for prototype; lookup path is tenant-scoped) |
| Safety | Shared wellness policy + tenant overrides |
| Limits | Max turns retained, max tool calls/turn, rate class |

**v1 must:** no session/catalog bleed across tenants; secrets never in client payloads.  
**v1 defer:** process-per-tenant, per-tenant billing, custom tool binaries.

**Locked tenant timeline:** multi-tenant is **structural hygiene for years** — one live brand (`huqingyutang`). TenantPack + `tenant_id` on every path is enough; **no TenantConfig CMS / white-label admin** until a real second brand appears.

### 4.2 KEEP vs DROP (harness weight gate)

**KEEP**

- Single ReAct advisor loop
- Toolkit registration with tiny allowlist
- MCP-shaped product port (interface + optional server)
- Streaming events to Web (text + structured cards)
- Short session memory; tenant+session keys
- Pre/post safety middleware (grounding + disclaimer + refusal)
- TenantPack; catalog swap behind the same three tools

**DROP for v1**

- AgentScope Runtime Engine / Sandbox / Deployer / AaaS
- Skills hot-reload ecosystem
- Multi-agent pipelines / Agent Team / Redis inbox
- Code-exec / browser / GUI sandboxes
- Long-term memory / profile memory
- Embedding voice realtime inside the agent (Xiaozhi owns voice)
- Full OTel mesh (structured logs enough)

### 4.3 Session lifecycle (Xiaozhi + agent)

1. **OPEN** — Web `createSession({ tenant_id })` → API binds TenantPack.  
2. **VOICE TURN** — Xiaozhi ASR → **final transcript only** → API turn (SSE or poll) → ReAct + tools → stream text/cards/disclaimer → Web TTS.  
3. **TEXT TURN** — same path; TTS optional.  
4. **BARGE-IN (client cancel)** — Web stops listen / cancels TTS + cooperative abort of in-flight reply. Does **not** require streaming partial ASR into the Advisor API in v1.  
5. **CLOSE** — TTL or explicit end; retain last N turns per cache/sync policy.

Xiaozhi never calls product tools. AgentScope never calls Xiaozhi. Web is the only voice bridge.

**Locked voice protocol:** Interaction API accepts **final transcripts** (and text) as turn input. Partial ASR stays ephemeral in the VoicePort/Web layer for UX only; do not design advisor turn contracts around partials until a later revision. VoicePort may still expose barge-in cancel hooks.

Turn events: `assistant_text*`, `product_cards[]`, `safety`, optional debug `tool_trace` (hidden in consumer UI). Prefer `display_text` + short `tts_text` when advice is long. Idempotent `clientRequestId` on every turn submit.

### 4.4 Runtime options (trade-offs)

| | A. Full harness port | **B. Advisor Runtime Slice (choose)** | C. Next.js-only thin agent |
|--|----------------------|---------------------------------------|----------------------------|
| Idea | Import desktop-agent / Runtime weight | Dedicated API + ReAct core + TenantPack + product port | Agent loop in Route Handlers |
| Demo fit | Overbuilt | Matches product sketch | Fast spike |
| Multi-tenant | Heavy | First-class | Awkward bolt-on |
| Decoupling | Yes + many couplings | Clean three-layer | Tangled |
| Ops | High | Medium-low | Low then debt |
| Verdict | Reject v1 | **Approve** | Spike only, not target |

---

## 5. Local / cloud data and multi-device sync

### 5.1 Source of truth

| Data | SoT | Local |
|------|-----|-------|
| Auth, tenant membership | Cloud | Opaque token + tenant id |
| Conversation / advice turns + product citation snapshots | Cloud (append-only) | Recent sessions + turn window |
| Live ASR/TTS / mic / in-flight traces | Ephemeral | Memory only — never disk |
| Catalog | Catalog service (not user data) | Short-TTL hits already shown |
| Future profile / regimen / cart | Cloud documents | Last-known + etag / optimistic overlay |
| UI prefs | LWW doc | Local-first OK |

**Invariants:** cloud wins on reconnect; local is a projection; turns get server `turnId` + monotonic `seq`; product citations are immutable snapshots; every durable record and cache key includes `tenant_id`.

### 5.2 Boundedness (hard caps)

| Resource | Cap | Eviction |
|----------|-----|----------|
| Session index | K = **20** | Drop oldest summaries |
| Turns / cached session | M = **40** | Drop older; fetch on demand |
| IndexedDB budget | Soft **25 MB**, hard **40 MB** | Global LRU; then network-only |
| Catalog hit cache | **100** entries, TTL **24h** | LRU + TTL |
| TTS / raw audio on disk | **0** | Never |

**Never cache:** other tenants’ data, raw mic blobs, secrets, full catalog dumps, payment credentials.

**Wipe local on:** logout, tenant switch, unsupported `cacheSchemaVersion`, account clear.

### 5.3 Sync protocol

| Domain | Protocol |
|--------|----------|
| Conversations | **Server-authoritative append streams** (`after_seq` pull or SSE) |
| UI prefs | LWW |
| Future profile / cart | Cloud doc + optimistic UI; **document LWW** on conflict; field-merge only if product forces it |
| CRDT | **Out of scope** until a concrete concurrent multi-writer need |

### 5.4 Multi-device and offline

- **One live voice writer** per session; other devices read after commit (seconds of lag OK).  
- Voice + agent **require network** — no offline advice commits; cached history is read-only offline.  
- Flaky net: retry with same `clientRequestId`; no double-append; no queueing voice blobs for later upload.

### 5.5 Sync options (trade-offs)

| Approach | Local growth | Consistency | Complexity | Verdict |
|----------|--------------|-------------|------------|---------|
| **Cloud SoT + bounded cache + append streams** | Controlled | Strong history | Low–medium | **Choose** |
| Offline-first + CRDT | Hard to bound | Strong merge | High | Reject |
| LWW including transcripts | Easy caps | History clobber risk | Low | Reject for conversations |
| Cloud-only, no local cache | Zero local | Strong online | Lowest | Reject (violates preference + UX) |
| Mirror full history on device | Unbounded | Strong when synced | Medium | Reject |

---

## 6. Ten-year extensibility seams

### 6.1 Own forever (stable core)

- Conversation domain (turn, session, reply, citations, safety flags)
- Advice policy (non-medical rails, tool-grounding, refusals)
- Product tool **names + schemas** (not MCP wire format)
- Catalog entity model (additive fields)
- Tenant config surface
- Identity + user-data boundary (cloud + cache policy)
- Channel-agnostic interaction events (`user_message`, `assistant_message`, `tool_invoked`, `product_presented`, `cta_shown`)

### 6.2 Named ports (replaceable adapters)

1. **VoicePort** — Xiaozhi v1; final transcripts + TTS + local barge-in cancel; partial ASR optional UX-only  
2. **AgentRuntimePort** — AgentScope-light v1 host  
3. **ModelPort** — LLM provider SDK outside core  
4. **ProductToolsPort** — stable tools; MCP/CLI = transport  
5. **CatalogPort** — mock → real API  
6. **ChannelPort** — Web → WeChat mini-program → others  
7. **UserDataPort** — cloud CRUD + sync + cache policy  
8. **TenantConfigPort** — brand/catalog/flags  
9. **CommercePort** — stub only (disabled CTAs)  
10. **InsightsPort** — do not build; later consume append-only events  

**Hard rule:** domain never imports Xiaozhi, AgentScope, or a model SDK — only adapters do. Prompts/policy live in core or TenantPack.

### 6.3 Versioning

- Start at **`v1` everywhere**; additive fields within major.  
- Envelopes carry `schemaVersion`; ignore-unknown for events.  
- Tool schemas: optional fields OK; required-field changes = major.  
- Local cache: on unsupported major → wipe partition, refetch.  
- Dual-serve only when a partner forces a breaking bump.

### 6.4 Channel strategy

One Interaction API; shells own layout/auth bridge only. Feature flags per channel (`voice.asr`, `commerce.cart`, …). No WeChat domain fork. Text path stays first-class forever (survives voice-vendor loss).

### 6.5 Abstract now vs later

| Must-have seams in v1 | Do NOT abstract early |
|-----------------------|------------------------|
| ProductToolsPort + mock CatalogPort | Plugin marketplace / BPM engine |
| VoicePort boundary | Multi-agent society / heavy graphs |
| Interaction event envelope | Payment ledger, OEM warehouse |
| `tenantId` on all core calls | Admin CLI platform / white-label CMS |
| Commerce CTA stubs + flags | “Everything as MCP” |
| Cache bounds + `cacheSchemaVersion` | Parallel API majors from day one |

### 6.6 Continuity options (trade-offs)

| Topic | Choose | Reject |
|-------|--------|--------|
| Overall shape | **Ports at named seams** | Framework-is-the-app; microservices-per-vendor |
| Voice | VoicePort + one Xiaozhi adapter | Deep SDK in domain; multi-provider mixer in v1 |
| Agent host | AgentScope-light behind AgentRuntimePort | Full desktop harness; or skip Port |
| Tools | ProductToolsPort; MCP/CLI adapter | MCP-only everywhere; direct DB from agent |
| Channel | Shared Interaction API | WeChat fork |
| User data | Cloud canonical + bounded cache | Local-first CRDT; or no cache |

---

## 7. Cross-cutting: safety, brand, observability

| Concern | Architecture rule |
|---------|-------------------|
| **Safety** | Pre-filter diagnosis asks; hard post-filter — no SKU claims without tool results; always append disclaimer; refusal templates + offline clinician guidance |
| **Brand** | Runtime owns copy/persona via TenantPack; Next owns visual tokens per Guochao Now UI system |
| **Observability v1** | Structured logs + turn ids; defer full OTel mesh |
| **Tool traces** | Debug/demo only; not in user sync or local cache |
| **Tests** | Under `tests/` only when implementation starts |

---

## 8. Consolidated decision log

| # | Decision | Choice |
|---|----------|--------|
| D1 | Runtime topology | Separate Advisor Agent API; AgentScope in-process there |
| D2 | Harness weight | Light slice (Option B); not full Runtime / desktop harness |
| D3 | AgentScope binding | **Locked:** TypeScript SDK primary; Python sidecar contingency only if TS spike blocked |
| D4 | Tools | 3 product tools; MCP-shaped port; in-process v1; MCP wrapper optional toggle |
| D5 | Multi-tenant | TenantPack + session key isolation; `huqingyutang` = tenant zero |
| D5a | Second-tenant timeline | **Locked:** hygiene-only for years; no TenantConfig CMS until a real second brand |
| D6 | Voice | Xiaozhi client-only behind VoicePort |
| D6a | Voice turn protocol | **Locked:** final-transcript turns into Advisor API; partial ASR ephemeral/UX-only; barge-in = client cancel |
| D7 | Safety | Middleware-enforced grounding + disclaimer + refusal |
| D8 | User data SoT | Cloud durable; local bounded projection |
| D9 | Conversations sync | Server-authoritative append + `clientRequestId` |
| D10 | Multi-device | Single live voice writer; others catch up after commit |
| D11 | Offline | Read cached history only; no offline voice commits |
| D12 | Cache caps | K=20, M=40, 25–40 MB, catalog TTL 24h, no audio disk cache |
| D13 | CRDT | Deferred / out of scope |
| D14 | Continuity | Named ports + additive `v1` schemas; own domain core |
| D15 | Channels | One Interaction API; Web first; WeChat second consumer |
| D16 | Later commerce/insights | Feature-flag stubs + event spine; no fake platforms |
| D17 | Multi-device catch-up (v1) | **Locked default:** polling `after_seq` is enough for prototype; SSE optional later |

---

## 9. Locked decisions (architecture group — 2026-12-06)

User directed the architecture group to decide Q1–Q3 without re-asking. Expert recommendations applied:

| # | Question | Locked choice | Rationale |
|---|----------|---------------|-----------|
| **L1** | AgentScope TS vs Python sidecar | **TypeScript primary** | Stack is Next/Node; one language boundary. Time-box a TS maturity spike; Python sidecar only if MCP/session gaps block — contingency, not plan. |
| **L2** | Xiaozhi final-transcript vs partial ASR now | **Final-transcript turns into Advisor API** | Simpler turn contract, idempotency, and grounding. Partials stay ephemeral in VoicePort/Web for UX. Client barge-in cancel (stop TTS / abort turn) is in scope; streaming partials to the agent is deferred. |
| **L3** | Second-tenant hygiene vs near-term brand | **Hygiene-only for years** | `tenant_id` + TenantPack everywhere; one live brand. Richer TenantConfig CMS waits for a real second brand — avoid premature white-label platform. |

Low-risk defaults also locked (were open Q7 / Q10):

| # | Topic | Locked choice | Rationale |
|---|-------|---------------|-----------|
| **L4** | MCP in demo path | In-process hot path; MCP wrapper optional toggle | Already D4; proving swap ≠ requiring MCP on the critical demo path |
| **L5** | SSE vs polling | Polling `after_seq` for v1 multi-device catch-up | Enough for prototype lag; SSE when latency budget forces it |

---

## 10. Approval checklist

Please approve or amend:

1. **Option B — Advisor Runtime Slice** + KEEP/DROP gate in §4.2  
2. **TenantPack** multi-tenancy with one live brand (**hygiene-only** — L3)  
3. **In-process product port first**; MCP wrapper as swappability proof, not hot path (L4)  
4. **Cloud SoT + bounded cache + append-stream conversations**  
5. **Cache caps** in §5.2 and wipe-on-logout/tenant-switch  
6. **Single live voice writer**; offline = read-only  
7. **Named ports** in §6.2; AgentScope + Xiaozhi are adapters, not the architecture  
8. **Additive `v1` versioning**; CRDT and heavy harness deferred  
9. **Must-have seams only** in §6.5; payment/ops/OEM warehouse stay out  
10. **L1–L3 locked language / voice protocol / tenant timeline** (§9)

---

## 11. Remaining open questions

Still need owner input (not decided by architecture defaults):

1. **Identity** — when does a stable `userId` get minted (anonymous web → phone/WeChat union-id) for future regimens?  
2. **Cloud retention / delete** — conversation retention period and user “delete my history” requirements?  
3. **Household vs personal login** — shared family device expectations for logout-wipe?  
4. **desktop-agent reference** — which harness patterns are explicitly in-bounds (memory, tool registry, eval) vs forbidden weight? (gitee auth still required to inspect)  
5. **Catalog authority** — who owns official contraindications when mock → real API?

---

## 12. Risks

| Risk | Mitigation |
|------|------------|
| Scope creep back into full harness | KEEP/DROP as review gate |
| Safety theater (disclaimer-only) | Hard grounding + refusal middleware |
| Fake multi-tenancy (`tenant_id` ignored) | Tenant on every path + cache key |
| Xiaozhi or AgentScope churn | VoicePort / AgentRuntimePort + golden fixtures |
| Local cache unbounded / PII on shared devices | Hard caps + logout wipe + no audio |
| Premature WeChat domain fork | Interaction API mandatory; no copy of advice policy |
| Over-abstracting Commerce/Insights | Stubs and append-only events only |

---

## 13. What happens after approval

1. Remaining open questions (§11) can be answered later without blocking the locked L1–L5 core.  
2. Fold this architecture into an implementation plan (Superpowers: writing-plans) when coding starts.  
3. Do **not** implement the product app from this discussion alone.  
4. First implementation slices should prove: TenantPack + TS Advisor API + final-transcript turn API + three tools + bounded cache + VoicePort boundary — before any harness expansion or partial-ASR contracts.

---

## Document control

| Item | Value |
|------|-------|
| Type | Consolidated architecture design for approval |
| Inputs | Product design spec; UI system; preferences; focus A/B/C analyses |
| Locked 2026-12-06 | L1 AgentScope TS; L2 final-transcript turns; L3 tenant hygiene-only; L4 MCP optional; L5 polling v1 |
| AgentScope public reference | `@agentscope-ai/agentscope` (TS: ReAct Agent, Toolkit, MCP, event stream) — used as light host, not full platform |
| desktop-agent | Preferred pattern source; repo not accessible this run (auth) — decisions do not depend on copying its weight |
| Next | User approval of remaining checklist → implementation planning (separate track) |
