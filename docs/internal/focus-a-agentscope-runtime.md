# Multi-tenant AgentScope Light Runtime — Architecture Analysis

Date: 2026-12-06 (Asia/Shanghai)  
Status: Design analysis for approval (no implementation)  
Project: private_community  
Focus: **(A) Multi-tenant AgentScope runtime shape**  
Companion: [`2026-12-06-huqingyutang-voice-advisor-design.md`](./2026-12-06-huqingyutang-voice-advisor-design.md)

---

## Verdict (read this first)

**Recommend Option B — “Advisor Runtime Slice”:** a thin **Advisor Agent API** process that embeds a **single ReAct agent** via AgentScope’s core SDK (prefer **TypeScript** `@agentscope-ai/agentscope` to stay next to Next.js), with **tenant packs**, **session memory**, **safety middleware**, and a **product-tool port** (MCP-shaped; in-process for v1, stdio MCP optional).

**Do not** adopt the full AgentScope Runtime / desktop-agent harness for v1 (no sandbox farm, no skill hot-reload, no Agent Team / Redis message bus, no Electron workspace, no multi-agent pipelines).

This keeps: ReAct + Toolkit + MCP client + streaming events + session state.  
This drops: Engine/Deployer weight, sandboxes, skills ecosystem, team orchestration, full observability stack.

---

## 1. Recommended runtime topology

### 1.1 Process / service boundaries

```
┌─────────────────────────────────────────────────────────────┐
│  Web App (Next.js)                                          │
│  · Brand UI / conversation surface                          │
│  · Xiaozhi SDK: ASR in, TTS out (client-owned)              │
│  · Never talks to CLI/MCP directly                          │
└───────────────────────────┬─────────────────────────────────┘
                            │ HTTPS JSON (+ optional SSE)
                            │ tenant_id, session_id, turn text
                            ▼
┌─────────────────────────────────────────────────────────────┐
│  Advisor Agent API  ←── AgentScope sits HERE                │
│  · Tenant resolve → brand pack + model key + safety policy  │
│  · Session store (turn history, short memory)               │
│  · Safety rails (pre/post reply middleware)                 │
│  · Single ReAct Advisor agent (AgentScope Toolkit)          │
│  · Streams: text deltas + product card events + disclaimer  │
└───────────────────────────┬─────────────────────────────────┘
                            │ ProductToolsPort (MCP-shaped)
                            ▼
┌─────────────────────────────────────────────────────────────┐
│  Product Tools                                              │
│  v1 default: in-process adapter → mock catalog JSON         │
│  optional: MCP stdio/HTTP server wrapping same CLI surface  │
│  tools: search_products | get_product | check_contraindications │
└─────────────────────────────────────────────────────────────┘
```

| Boundary | Owns | Does not own |
|----------|------|--------------|
| **Web App** | Xiaozhi voice I/O, UI sync of cards/TTS, push-to-talk UX | Agent reasoning, catalog, model keys |
| **Advisor Agent API** | Sessions, safety, AgentScope ReAct loop, tenant config | ASR/TTS, payment, operator admin |
| **Product Tools** | Catalog query semantics + mock/real adapter | Voice, prompts, brand copy |

### 1.2 Where AgentScope sits

AgentScope is **library-in-process** inside the Advisor Agent API — not a separate “Runtime Engine” deployment and not co-located with the Next.js request handlers for the agent loop.

**Why not embed AgentScope inside Next.js Route Handlers for v1?**

- Voice turns need long-lived session state and streaming; API Routes / serverless timeouts fight that.
- Multi-tenant model keys and tool timeouts want a dedicated process with clear concurrency limits.
- Keeps voice SDK (browser) and agent runtime (server) failure domains separate — matches the product principle “voice / agent / product tools decoupled.”

**Language pick (decisive):** use **AgentScope TypeScript** for the Advisor API so the monorepo stays Node-native with Next.js. Fall back to a **Python AgentScope sidecar** only if TS package maturity blocks MCP/session needs during build — treat that as a contingency, not the plan.

### 1.3 Deployment shape (v1)

- Local: `next dev` + `advisor-api` (one Node process) + mock catalog file on disk.
- Cloud later: same two services; Product Tools stay in-process until a real catalog API justifies a third service.
- No K8s sandbox pool, no Agent-as-a-Service Deployer, no Redis message-bus for multi-agent teams in v1.

---

## 2. Multi-tenant model

### 2.1 Tenant = brand pack + isolation keys

v1 ships **one live tenant** (`huqingyutang`) but every request is tenant-scoped so adding brands later does not rewrite the core.

| Isolation plane | Mechanism | v1 concreteness |
|-----------------|-----------|-----------------|
| **Config** | `TenantPack` loaded by `tenant_id` | JSON/YAML pack on disk or DB row |
| **Brand pack** | System prompt, tone, disclaimer text, UI tokens reference | Huqingyutang pack only |
| **Tools** | Allowlist + catalog adapter binding | Same 3 product tools; catalog path per tenant |
| **Sessions** | Key = `(tenant_id, session_id)`; optional `user_id` | In-memory/Redis; no cross-tenant read |
| **Model keys** | Resolved via tenant secret ref → env/vault | One shared key OK for prototype; *lookup path* is tenant-scoped |
| **Safety policy** | Refusal categories, grounding rules | Shared wellness policy + tenant overrides |

### 2.2 TenantPack sketch (conceptual fields)

- `tenant_id`, `display_name`
- `brand`: system prompt fragments, voice persona notes, disclaimer string
- `catalog`: `{ kind: "mock_json" \| "http_api", locator: "..." }`
- `tools.allowlist`: `["search_products","get_product","check_contraindications"]`
- `model`: `{ provider, model_name, secret_ref }`
- `safety`: `{ refuse_diagnosis: true, require_tool_grounding: true, always_append_disclaimer: true }`
- `limits`: max turns retained, max tool calls per turn, rate limit class

### 2.3 Isolation guarantees (v1 bar)

**Must:**

- No session memory bleed across tenants.
- Catalog adapter cannot open another tenant’s locator.
- Model secret refs never appear in client payloads or logs.

**Defer:**

- Hard process-per-tenant isolation.
- Per-tenant billing meters.
- Per-tenant custom tool binaries.

### 2.4 Data locality (from project preferences)

- Conversation cache: **local/ephemeral + cloud session store** with **bounded local growth** (ring buffer / TTL / max turns).
- Mock catalog: read-only artifact, not user data.
- No full personal health record store in v1 (per product non-goals).

---

## 3. Session / conversation lifecycle with Xiaozhi

### 3.1 Ownership split

| Concern | Owner |
|---------|--------|
| Mic capture, ASR, barge-in, TTS playback | **Xiaozhi SDK in Web App** |
| Session create/resume, agent turn, tool calls, safety | **Advisor Agent API** |
| Product facts | **Product Tools** |

Xiaozhi never calls Product Tools. AgentScope never calls Xiaozhi APIs. The Web App is the only voice bridge.

### 3.2 Lifecycle

```
1. OPEN
   Web: createSession({ tenant_id }) → session_id
   API: allocate SessionState, bind TenantPack, seed system prompt + disclaimer policy

2. VOICE TURN (happy path)
   User holds PTT → Xiaozhi ASR → transcript text
   Web POST/SSE /turns { session_id, text, channel: "voice" }
   API pre-safety (refuse clear medical-diagnosis asks early if policy hits)
   AgentScope ReAct:
     reason → maybe tool(search/get/check) → grounded advice
   API post-safety (append disclaimer; strip ungounded SKU claims)
   Stream to Web: text_delta* · product_card* · turn_done(disclaimer)
   Web: render cards + feed final/advice text to Xiaozhi TTS

3. TEXT TURN
   Same path; channel: "text"; skip TTS or optional

4. INTERRUPT / BARGE-IN
   Web cancels TTS + signals turn cancel
   API: cooperative cancel of in-flight reply (AgentScope interrupt if available; else abort controller)
   Partial text may be discarded; session remains open

5. IDLE / CLOSE
   TTL expire or explicit endSession
   Persist summary optional (v1: drop or keep last N turns only)
```

### 3.3 Turn contract (logical)

**Request:** `tenant_id`, `session_id`, `input_text`, `channel`, optional `client_context` (e.g. stated conditions already collected — not a medical record).

**Response events:**

- `assistant_text` (streamed)
- `product_cards[]` `{ id, name, benefit_summary, cautions }`
- `safety` `{ disclaimer, refused?: boolean, refusal_reason? }`
- `tool_trace` (debug/demo only; hide in consumer UI)

### 3.4 Sync rule for voice + UI

Advice spoken by TTS **must** be the same string (or a deliberate short TTS variant) as the on-screen advisor text. Product cards are **visual companions**, not spoken SKU dumps unless the copy explicitly names them.

---

## 4. Tool registration surface and harness weight

### 4.1 Product tool surface (stable)

| Tool | Role |
|------|------|
| `search_products` | Symptom / tag / keyword → SKU hits |
| `get_product` | SKU detail |
| `check_contraindications` | Screen stated conditions / meds vs SKU |

These are the **only** tools the Advisor agent registers in v1.

### 4.2 MCP vs in-process

| Mode | When | Pros | Cons |
|------|------|------|------|
| **In-process ProductToolsPort** (recommended v1) | Default | Lowest latency, simplest deploy, easy tests | Not a real MCP process yet |
| **MCP stdio/HTTP server** wrapping same CLI | CI / swap drill / future operators | Proves swappability; matches product sketch | Extra process, schema drift risk |
| **AgentScope Toolkit registers MCP client** | When MCP server exists | Native AgentScope path | Heavier local setup |

**Recommendation:** define a **single tool schema** shared by:

1. CLI (argv → JSON stdout) — internal, never user-facing  
2. In-process adapter (v1 agent path)  
3. MCP server thin wrapper (optional second binding)

Agent registers tools through AgentScope `Toolkit`. Whether Toolkit calls in-process functions or an MCP client is a **binding choice**, not an agent rewrite.

### 4.3 Light vs heavy harness trade-offs

| Capability | Desktop-agent / full AgentScope Runtime harness | This project v1 |
|------------|--------------------------------------------------|-----------------|
| ReAct advisor loop | Yes | **Keep** |
| Toolkit + MCP | Broad skills + many MCPs | **Keep pattern; 3 tools only** |
| Skills hot-reload / skills repo | Central | **Drop** |
| Bash / filesystem / browser sandbox | Central | **Drop** |
| Electron / desktop workspace | Central | **Drop** |
| Agent Team / multi-agent bus | Available in AS 2.0 service | **Drop** |
| Engine + Deployer + AaaS | Full Runtime | **Drop** |
| OTel full-stack | Production harness | **Defer** (structured logs enough) |
| Session + memory | Rich / long-term | **Keep short session memory only** |
| HITL / permission framework | Fine-grained | **Keep only safety rails + disclaimer** |
| Voice realtime inside agent | Possible in AS | **Drop** — Xiaozhi owns voice |

---

## 5. KEEP vs DROP for v1 lightness

### KEEP (steal the pattern, not the weight)

1. **Single ReAct agent** as the advisor brain.  
2. **Toolkit registration** with a tiny allowlist.  
3. **MCP-shaped product port** (interface + optional server).  
4. **Streaming event model** to the Web UI (text + structured cards).  
5. **Session state** keyed by tenant + session.  
6. **Middleware / hooks** for pre/post safety (grounding + disclaimer + refusal).  
7. **TenantPack** as the multi-tenant unit (even with one brand).  
8. **Catalog swap point** behind the same three tools.

### DROP (explicit non-goals for runtime v1)

1. Full **AgentScope Runtime Engine / Sandbox / Deployer**.  
2. **Desktop skills ecosystem** and hot-reload skill dirs.  
3. **Multi-agent pipelines**, agent-as-tool fan-out, Agent Team / Redis inbox.  
4. **Code-exec / browser / GUI sandboxes**.  
5. **Long-term memory / Mem0 / profile memory** (post-v1).  
6. **Operator admin CLI** as a product surface.  
7. **Embedding AgentScope inside Xiaozhi** or giving the agent mic control.  
8. **Per-tenant process isolation** and full observability mesh.

### Contained “maybe later” (do not build now; leave seams)

- Real catalog HTTP adapter behind ProductToolsPort.  
- Redis/Postgres session store when multi-instance.  
- Enabled repurchase tools as additional allowlisted tools.  
- Python AgentScope sidecar if TS SDK gaps appear.

---

## 6. Options and recommendation

| | **A. Full harness port** | **B. Advisor Runtime Slice (recommended)** | **C. Next.js-only thin agent** |
|--|--------------------------|--------------------------------------------|--------------------------------|
| **Idea** | Bring desktop-agent / AgentScope Runtime patterns (skills, sandbox, Engine) into the web product | Dedicated Advisor API + AgentScope ReAct core + tenant packs + product port | Agent loop inside Next.js Route Handlers; tools as local functions |
| **Fit to v1 demo** | Overbuilt; slow path to consumer voice demo | Matches product sketch; demoable; extensible | Fastest spike; weak multi-tenant / session story |
| **Multi-tenant** | Possible but heavy | First-class TenantPack | Bolted on awkwardly |
| **Decoupling voice/agent/tools** | Yes, but many extra couplings | Clean three-layer split | Voice and agent tangle in one app process |
| **Swap real catalog** | Yes | Yes (port + MCP) | Yes, but discipline erodes |
| **Ops cost** | High | Medium-low | Low initially, debt later |
| **Risk** | Schedule blowup; wrong product shape | Need discipline not to grow into A | Rework when sessions/tenants matter |

### Recommendation

**Choose B.**

- Satisfies approved product architecture without importing desktop-agent weight.  
- Puts AgentScope where it belongs (advisor loop), Xiaozhi where it belongs (client voice), MCP/CLI where they belong (product facts).  
- Multi-tenant is real in the data model from day one (`huqingyutang` as tenant zero).  
- Escape hatches to MCP process and real catalog without rewriting the agent.

**Reject A** for v1: harness features (sandbox, skills, teams) do not serve a consumer wellness advisor demo.  
**Reject C** as the target architecture: acceptable only as a 1–2 day spike, not as the extensibility success criterion in the product spec.

---

## 7. Open questions / risks

| # | Topic | Why it matters | Suggested default if undecided |
|---|-------|----------------|--------------------------------|
| 1 | **AgentScope TS maturity vs Python** | Product stack is Next/Node; Python AS is more battle-tested | Commit to TS; time-box spike; sidecar only if blocked |
| 2 | **Xiaozhi turn protocol** | Streaming partial ASR vs final transcript only changes API | Design for **final transcript turns** first; partials later |
| 3 | **Session store** | Single-node memory dies on restart / scale-out | In-memory for local demo; Redis interface ready |
| 4 | **Model key tenancy** | Shared key vs per-tenant secrets | Shared key + `secret_ref` indirection in TenantPack |
| 5 | **Grounding enforcement strength** | Soft prompt vs hard “no SKU without tool result” filter | **Hard post-filter** on product claims for v1 safety bar |
| 6 | **Medical refusal boundary** | Wellness vs diagnosis is fuzzy in Chinese consumer speech | Fixed refusal templates + “see offline clinician” path |
| 7 | **MCP in demo path** | Showing MCP may be a stakeholder want | Keep in-process default; ship MCP wrapper as **toggle**, not critical path |
| 8 | **TTS/advice length** | Long grounded answers hurt voice UX | Allow `tts_text` short form + full `display_text` in turn_done |
| 9 | **Concurrent voice turns** | Double-submit / network retry | Idempotent `client_turn_id` on turn API |
| 10 | **Brand pack vs UI design system** | Runtime brand strings vs Next UI tokens | Runtime owns **copy/persona**; Next owns **visual tokens** (see UI design system doc) |

### Primary risks to call out

1. **Scope creep back into full harness** — treat KEEP/DROP as a gate in review.  
2. **Safety theater** — disclaimer alone is insufficient; tool-grounding + refusal must be enforced in middleware, not only prompted.  
3. **Fake multi-tenancy** — if `tenant_id` is ignored in session/catalog paths, later brands force a rewrite (fails the v1 success criterion).

---

## 8. Decision log (proposed)

| Decision | Choice |
|----------|--------|
| Runtime topology | Separate Advisor Agent API; AgentScope in-process there |
| Harness weight | Light slice (Option B); not full Runtime / desktop harness |
| AgentScope binding | Prefer TypeScript SDK; Python sidecar contingency only |
| Tools | 3 product tools; MCP-shaped port; in-process v1; MCP server optional |
| Multi-tenant | TenantPack + session key isolation; `huqingyutang` = tenant zero |
| Voice | Xiaozhi client-only; agent consumes/produces text (+ cards) |
| Safety | Pre/post middleware; disclaimer always; hard grounding for SKUs |
| Memory | Short session only; bounded growth |
| Out of v1 runtime | Sandbox, skills hot-reload, multi-agent team, long-term memory, AaaS Deployer |

---

## 9. Approval ask

Please approve or amend:

1. **Option B** as the runtime shape.  
2. **KEEP/DROP** list in §5.  
3. **TenantPack** as the multi-tenant unit with one live brand.  
4. **In-process product port first**, MCP wrapper as swappability proof—not the hot path.

Once approved, implementation planning can proceed against the product spec without importing desktop-agent harness weight.
