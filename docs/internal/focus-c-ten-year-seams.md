# Focus C — 10-Year Extensibility & Evolution Seams

Date: 2026-12-06  
Status: Design analysis for approval (no implementation)  
Project: private_community / Huqingyutang AI-native private-domain voice advisor  
Companion to: `docs/specs/2026-12-06-huqingyutang-voice-advisor-design.md`

## Verdict

**Own the domain core; treat every vendor and channel as a replaceable adapter behind versioned contracts.** Continuity comes from stable conversation/session semantics, product-tool interfaces, tenant config, and additive data schemas — not from locking AgentScope, Xiaozhi, or a particular model provider into the domain. Abstract only the seams that product already named for post-v1; leave payment, WeChat ops, OEM pipelines, and deep agent frameworks concrete until a real second implementation forces a seam.

---

## 1. Stable core vs replaceable adapters

### Stable core (own forever)

These are brand/business meaning, not vendor APIs. Change them slowly and version them.

| Core | Responsibility |
|------|----------------|
| **Conversation domain** | Turn, session, utterance (text + optional audio refs), advisor reply, product citations, safety/disclaimer flags |
| **Advice policy** | Non-medical rails, grounded-in-tools rule, refusal templates |
| **Product tool contract** | `search_products` / `get_product` / `check_contraindications` (+ later cart/profile tools) as *capability names + schemas*, not MCP wire format |
| **Catalog entity model** | SKU identity, benefits, suitability, contraindications, usage — additive fields only |
| **Tenant config surface** | Brand pack, catalog binding, feature flags, voice/locale, disclaimer copy |
| **Identity & user data boundary** | Cloud user record + local cache policy (TTL, size bound, sync keys) |
| **Channel-agnostic interaction events** | `user_message`, `assistant_message`, `tool_invoked`, `product_presented`, `cta_shown` |

### Named seams (replaceable adapters)

```
[Channel shell]  Web | WeChat mini-program | future apps
       ↕  Channel Adapter (render + input capture only)
[Interaction API]  versioned events + session
       ↕
[Advisor Runtime]  AgentScope-light *or* other orchestrator
       ↕  Runtime Adapter
[Model Provider]  LLM / multimodal
       ↕  Model Adapter
[Voice Provider]  Xiaozhi ASR/TTS *or* successor
       ↕  Voice Adapter (audio in/out + stream events)
[Product Tools Port]  stable tool schemas
       ↕  Tool Adapter
[Catalog / Commerce / Profile / Insights backends]
```

**Explicit seam list to approve:**

1. **VoicePort** — ASR start/stop, partial/final transcripts, TTS synthesize/stream, barge-in. Xiaozhi is v1 implementation, not the core.
2. **AgentRuntimePort** — run turn with tools + policy; session memory hooks. AgentScope-light is preferred v1 host, swappable.
3. **ModelPort** — chat/completions (+ later multimodal). Keep prompts/policy in core; provider SDK outside.
4. **ProductToolsPort** — tool *names + JSON Schema*; MCP/CLI is one transport adapter to mock or real catalog.
5. **CatalogPort** — behind ProductToolsPort; mock JSON → real product API without changing tool names.
6. **ChannelPort** — map channel payloads ↔ interaction events; no domain logic in WeChat/Web shells.
7. **UserDataPort** — cloud CRUD + sync; local cache is a policy of this port, not a free-for-all Store.
8. **TenantConfigPort** — load brand/catalog/feature flags per tenant.
9. **CommercePort** *(post-v1, stub only)* — cart/list/repurchase; disabled CTAs bind to this port’s future methods.
10. **InsightsPort** *(post-v1, do not build)* — event export only; OEM analytics consumes exported events, never reaches into agent internals.

### Decision

**Hexagonal / ports-and-adapters at these named seams only.** Do not introduce a general plugin framework or DI mega-container in v1. One interface file (or package) per seam + one adapter is enough.

---

## 2. Versioning strategy

### Principles

- **Contracts version independently** from deployment tags.
- **Additive-first:** new fields/tools/events OK; renames/removals require a major bump and a dual-run window.
- **Wire format ≠ domain contract:** MCP tool JSON, Xiaozhi websocket frames, and WeChat mini-program messages are adapter concerns. Domain schemas live in a `contracts/` (or equivalent) package owned by the core.

### What gets a version

| Artifact | Scheme | Compatibility rule |
|----------|--------|--------------------|
| **Interaction / Advisor HTTP (or RPC) API** | `v1` URL or header `Accept: application/vnd.hqyt.advisor.v1+json` | Additive fields only within major; breaking → `v2` with ≥1 release dual-serve |
| **Tool schemas** | Semver on schema registry (`product-tools@1.x`) | Same tool name may gain optional fields; required-field changes = major |
| **Conversation events** | Envelope `{ schemaVersion, type, payload }` | Consumers ignore unknown fields; unknown *types* are logged/skipped, not fatal |
| **Tenant config** | `configSchemaVersion` + feature flags | New flags default off; removing a flag requires migration note |
| **Local cache records** | `cacheSchemaVersion` per record type | On mismatch: discard or migrate-up; never block cloud truth |
| **Catalog documents** | `catalogSchemaVersion` | Mock and real API both emit domain SKUs at current major |

### Tooling discipline

- Publish **golden fixtures** per major (sample turns, tool I/O, events).
- Adapters declare **supported contract majors**; boot fails loud on unsupported major.
- Deprecation: mark in schema docs → dual-write/read one release → remove.

### Decision

**Start at `v1` everywhere with additive evolution.** Do not invent a multi-major matrix in v1. Keep one live major until a channel or catalog partner forces a break.

---

## 3. Surviving AgentScope / Xiaozhi / model-provider churn

### Threat model

| Churn source | Failure mode if coupled |
|--------------|-------------------------|
| AgentScope API / “desktop-agent” weight | Rewrite of session + tools |
| Xiaozhi SDK | Voice UX rewrite; transcript/TTS timing breaks |
| Model provider / prompt APIs | Prompt and tool-calling rewrite |
| MCP transport | Tool rewrite mistaken for domain change |

### Hard rules

1. **Domain never imports Xiaozhi, AgentScope, or a model SDK.** Only adapters do.
2. **Prompts and safety policy live in core** (or tenant config), passed *into* the runtime adapter — not buried in AgentScope graphs.
3. **Tool calling is defined as ProductToolsPort invocations.** If AgentScope wants MCP, the runtime adapter translates Port ↔ MCP; the catalog still speaks Port.
4. **Voice is streaming events, not SDK objects.** Core sees `PartialTranscript` / `FinalTranscript` / `AudioChunkOut`, never Xiaozhi session classes.
5. **Keep AgentScope “light”:** use it as an orchestrator host (turn loop + tool dispatch), not as the product’s memory, auth, multi-tenant, or UI shell. Prefer patterns from the owner’s desktop-agent work; do not copy its full harness weight (per preferences).

### Swap playbooks (prove in design, not in v1 code volume)

- **Replace Xiaozhi:** new VoicePort adapter; same Interaction API; re-test barge-in and TTS sync.
- **Replace AgentScope:** new AgentRuntimePort adapter that still calls ProductToolsPort and ModelPort; session store stays in core/UserDataPort.
- **Replace model:** ModelPort adapter + prompt pack regression against golden fixtures.
- **Replace MCP:** ProductToolsPort stays; only Tool transport adapter changes (CLI direct, HTTP, MCP, etc.).

### Decision

**Anti-corruption adapters + golden turn fixtures** beat “framework-native” deep integration. Accept a thin translation layer forever; reject framework lock-in for 10-year continuity.

---

## 4. Channel strategy (Web → WeChat mini-program → others)

### Goal

One domain brain; many shells. **No fork of advice policy, tools, or catalog logic per channel.**

### Pattern

```
Web shell ────────┐
WeChat mini-program ┼─► ChannelPort ─► Interaction API (v1) ─► Advisor core
Future app / H5 ───┘
```

| Layer | Owns | Must not own |
|-------|------|--------------|
| Channel shell | Layout, push-to-talk UX, WeChat auth bridge, card rendering primitives | Product search, contraindications, prompt policy |
| ChannelPort | Auth token mapping, media upload URLs, CTA capability flags | SKU business rules |
| Core | Advice, tools, tenant, events | WeChat `wx.*` or DOM |

### Practical rules

- **Feature capability flags per channel** in tenant config (`voice.asr`, `commerce.cart`, `share.wechat`). Disabled repurchase CTAs already foreshadow this — shells hide/disable from flags, core may still emit `cta_shown`.
- **Auth:** Web session vs WeChat `code` login both resolve to the same `userId` via UserDataPort; do not create parallel user tables per channel.
- **Media:** store audio refs as URLs/ids in events; channel uploads through a media helper, not into agent memory blobs.
- **Mini-program constraints** (package size, WebView vs native components) stay in the shell. Prefer a shared design-token / card DTO so Web and mini-program render the same `ProductCard` payload.

### Decision

**Interaction API is the channel firewall.** Web is the first ChannelPort implementation; WeChat is the second consumer of the same API — not a rewrite. Reject “WeChat-first fork” even if ops later pressure for it; add operator tools as separate ports (post-v1), not as a second advisor.

---

## 5. Data model evolution

### Sources of truth

| Data | Truth | Local cache |
|------|-------|-------------|
| Catalog | Catalog backend (mock → API) | Optional read-through, short TTL, bounded |
| User profile / regimens | Cloud UserDataPort | Bounded mirror; cloud wins on conflict |
| Session / turns | Cloud (or ephemeral server) with optional local resume | Size-capped; purge oldest |
| Tenant config | Cloud / config service | Boot cache only |
| Insights aggregates | Downstream warehouse (future) | Never on device |

### Additive schema discipline

1. **Every persisted record carries `schemaVersion`.**
2. **New fields optional with defaults**; readers tolerate absence.
3. **Never reuse field names for new meanings.**
4. **Migrations are expand → backfill → contract:**
   - Expand: write new fields, keep old.
   - Backfill: job or lazy read-migrate.
   - Contract: remove old only after all readers ≥ new major.
5. **Local cache:** on unknown/newer major than app supports → wipe that partition, refetch; on older → migrate-up in place or wipe. Bound growth by max entries + max MB (config per tenant).
6. **Catalog SKUs:** stable `id` namespace per tenant; soft-deprecate SKUs (`status: retired`) rather than delete while historical advice cites them.
7. **Events for OEM insights:** append-only export (`product_presented`, `search_query_normalized`, `cta_clicked`). Insights systems version their own consumers; core does not embed OEM schemas.

### Decision

**Cloud is canonical for user and tenant data; local is a bounded performance cache.** Catalog identity and conversation events are the long-lived analytical spine — design them to be append-friendly from day one, even while v1 ships mock catalog and no OEM pipeline.

---

## 6. What NOT to abstract early vs must-have seams

### Must-have seams in v1 (cheap continuity)

| Seam | Why now |
|------|---------|
| ProductToolsPort (+ mock CatalogPort) | Spec success criterion; real API swap |
| VoicePort boundary (even if one Xiaozhi adapter) | Highest churn vendor |
| Interaction event envelope + `schemaVersion` | Channel + insights later |
| Tenant id on all core calls | Multi-tenant preference |
| Commerce CTA stubs bound to feature flags | Visible extension without fake abstraction |
| Local cache bounds + `cacheSchemaVersion` | Prevents silent disk rot |

### Do NOT abstract early (YAGNI)

| Temptation | Why wait |
|------------|----------|
| Full plugin/extension marketplace | No second plugin author yet |
| Generic workflow engine / BPM | Advice turns are not business processes |
| Multi-agent society / heavy AgentScope graphs | v1 is one advisor + tools |
| Payment / ledger abstraction | Non-goal; cart port stub is enough |
| WeChat ops / CSR tooling framework | Non-goal |
| OEM insights warehouse + ML feature store | Export events later; don’t design schemas for unknown SKU science |
| Admin CLI platform | Operator MCP post-v1 can be a second *tool host*, not a premature platform |
| Cross-brand white-label CMS | TenantConfigPort with a brand pack is enough until a second brand is real |
| Abstract “everything as MCP” | MCP is a transport; over-centering it couples you to one tool fashion |

### Decision

**Seams where a second implementation is already named in the product spec; concrete code everywhere else.** Over-architecture risk is higher than vendor risk for unpaid, unbuilt surfaces.

---

## 7. Explicit trade-offs table

| Topic | Option A | Option B | Option C | Recommendation |
|-------|----------|----------|----------|----------------|
| Overall shape | Framework-centric (AgentScope is the app) | Ports & adapters at named seams | Microservices per vendor | **B** — continuity without distributed sprawl |
| Voice | Deep Xiaozhi SDK in UI | VoicePort + Xiaozhi adapter | Multi-provider mixer in v1 | **B** — one provider now, seam ready |
| Agent host | Full desktop-agent harness | AgentScope-light behind AgentRuntimePort | Homegrown turn loop only | **B** — prefer light AgentScope; Port allows later C if needed |
| Tools | MCP-only everywhere | ProductToolsPort; MCP/CLI as adapter | Direct DB from agent | **B** — matches spec swap story |
| Channel | Separate WeChat fork | Shared Interaction API + ChannelPort | Super-app WebView only | **B** — Web first, mini-program second consumer |
| Versioning | Always break freely | Single major + additive | Parallel majors from day one | **B** until partner forces A→major bump |
| User data | Local-first CRDT | Cloud canonical + bounded cache | Cloud-only no offline | **B** — matches preferences |
| Commerce | Full cart domain now | Feature-flagged stubs + CommercePort later | Omit UI hooks | **B** — hooks already in UX spec |
| Insights | Embed OEM schemas now | Append-only interaction events only | Nothing | **B** — enough spine, no fake warehouse |
| Multi-tenant | Single-tenant hardcode | `tenantId` on core + TenantConfigPort | Full brand CMS | **B** — real multi-tenant without CMS |

---

## 8. Open questions / risks

### Open questions (need owner input before locking)

1. **Xiaozhi contract surface** — streaming vs request/response, barge-in, language packs: until credentials/docs arrive, VoicePort methods are provisional.
2. **AgentScope-light boundary** — which subset of the owner’s desktop-agent patterns is in-bounds (memory, tool registry, eval harness) vs explicitly excluded?
3. **Tenant model** — is Huqingyutang the only production tenant for years, with multi-tenant as structural hygiene, or is a second brand expected inside the 10-year window?
4. **Identity** — phone / WeChat union-id / anonymous web: when does a stable `userId` get minted for regimen personalization?
5. **Catalog authority** — who owns official contraindications when mock → real API (brand CMS, ERP, regulatory content team)?
6. **Compliance horizon** — wellness disclaimer may be insufficient if advice depth grows; does a future “licensed content” mode need a policy pack seam (likely yes, still config-driven)?

### Risks

| Risk | Impact | Mitigation |
|------|--------|------------|
| AgentScope upgrades force deep rewrites | High if coupled | RuntimePort + golden fixtures; keep harness thin |
| Xiaozhi lock-in / SDK abandonment | High for voice UX | VoicePort; keep text path first-class forever |
| MCP fashion fade or incompatible revisions | Medium | ToolsPort is source of truth; MCP optional |
| Premature WeChat fork under ops pressure | High continuity loss | Interaction API as mandatory gate; no domain copy |
| Local cache unbounded growth | Medium device pain | Hard caps + schema wipe policy |
| Event schema drift before insights exist | Medium later cost | Envelope + ignore-unknown from v1 |
| Over-abstracting Commerce/Insights | Medium velocity loss | Stubs and flags only until second implementation exists |
| Safety/policy drift per channel | High brand/legal | Policy in core/tenant config, not shell copy |

---

## Approval checklist

Approve or amend these decisions:

1. **Own domain core** (conversation, policy, product tools schemas, tenant, events); **adapters for voice, runtime, model, catalog transport, channel.**
2. **Version with additive `v1` + `schemaVersion` envelopes;** dual-serve only when breaking.
3. **AgentScope-light and Xiaozhi are adapters, not the architecture.**
4. **Channels consume one Interaction API;** no domain fork for mini-program.
5. **Cloud-canonical user data + bounded versioned local cache;** append-friendly events for future OEM insights.
6. **Must-have seams listed in §6 only;** explicitly defer payment, ops, OEM warehouse, plugin platforms.

---

## Document control

| Item | Value |
|------|-------|
| Focus | C — 10-year extensibility / evolution seams |
| Type | Design analysis (no implementation) |
| Depends on | Product design spec §6 principles, §11 extension points; preferences (multi-tenant, AgentScope-light, local+cloud cache) |
| Next | User/coordinator approval → fold seams into implementation plan when coding starts |
