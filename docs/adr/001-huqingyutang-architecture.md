# ADR 001 — Huqingyutang Voice Advisor Architecture

Date: 2026-12-06 (Asia/Shanghai)  
Status: **Proposed** (core L1–L5 locked by architecture group; remaining owner questions open)  
Full design: [`../specs/2026-12-06-huqingyutang-architecture.md`](../specs/2026-12-06-huqingyutang-architecture.md)

## Context

We need an extensible, multi-tenant architecture for a Huqingyutang consumer voice wellness advisor (Web App + Xiaozhi + mock product MCP/CLI). Preferences require AgentScope-light (not desktop-agent harness weight), and user data as local cache + cloud with bounded local growth. Continuity across ~10 years of vendor/channel churn matters as much as the v1 demo.

On 2026-12-06 the user asked the architecture group to **decide** three open questions from expert recommendations (do not re-ask).

## Decision

### Core shape

1. **Advisor Runtime Slice:** separate Advisor Agent API with a single AgentScope ReAct agent; Xiaozhi client-only; three product tools behind an MCP-shaped port (in-process v1).  
2. **Cloud SoT + bounded cache:** conversations are server-authoritative append streams; local IndexedDB is a capped projection (K=20 / M=40 / ~25–40 MB); no CRDT; no offline voice commits; one live voice writer per session.  
3. **Ports & additive `v1`:** own conversation/policy/tool schemas/tenant/events; adapters for voice, runtime, model, catalog transport, channel; defer payment, ops, OEM warehouse, plugin platforms.

### Locked 2026-12-06 (architecture group)

| ID | Decision | Choice | Rationale |
|----|----------|--------|-----------|
| **L1** | AgentScope language | **TypeScript primary** | Next/Node monorepo; one language boundary. Time-box TS maturity spike; Python sidecar only if blocked. |
| **L2** | Xiaozhi / turn protocol | **Final-transcript turns** into Advisor API | Simpler contracts and grounding. Partials stay ephemeral in VoicePort/Web. Barge-in = client cancel, not partial streaming to agent. |
| **L3** | Second-tenant timeline | **Hygiene-only for years** | TenantPack + `tenant_id` everywhere; one live brand. No TenantConfig CMS until a real second brand. |
| **L4** | MCP in demo path | In-process hot path; MCP optional toggle | Prove swap without putting MCP on the critical path. |
| **L5** | Multi-device catch-up | Polling `after_seq` for v1 | Enough for prototype; SSE later if latency forces it. |

## Consequences

- v1 stays demoable without importing sandboxes/skills/teams.  
- Advisor API is Node/TS; Python is escape hatch only.  
- Voice UX can show listening state locally without coupling advisor turns to partial ASR.  
- Multi-tenant plumbing stays cheap until a second brand is real.  
- Real catalog, repurchase, profiles, WeChat can land behind named ports without rewriting the advisor core.  
- Team must resist harness creep; KEEP/DROP list is a review gate.

## Alternatives considered

| Alternative | Why not |
|-------------|---------|
| Full desktop-agent / AgentScope Runtime harness | Wrong product weight for consumer voice advisor |
| Python AgentScope sidecar from day one | Extra language/ops boundary before TS is proven blocked |
| Next.js-only agent in Route Handlers | Weak session/tenant story; fails extensibility bar |
| Design advisor API for partial ASR streaming now | Overbuilds turn contract before Xiaozhi docs/credentials |
| Near-term TenantConfig CMS / second-brand platform | No second brand committed; YAGNI vs hygiene TenantPack |
| Offline-first + CRDT | Overkill; voice already needs network; hard to bound local |
| LWW on conversation transcripts | Risk of history clobber across devices |
| Framework-centric (AgentScope = the app) | Locks 10-year continuity to one vendor |

## Still open (owner)

Identity mint timing; cloud retention/delete; household vs personal login; desktop-agent in-bounds subset; catalog authority for contraindications. See full design §11.
