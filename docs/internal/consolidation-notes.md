---
cursor:
  subagentId: "bc-cc944427-57b3-5761-84b0-ac3feb2e779c"
---

# Architecture consolidation notes

Date: 2026-12-06 (Asia/Shanghai)

## Process

Spawned three parallel focus workers, then consolidated:

| Focus | Worker | Draft (moved to internal) |
|-------|--------|---------------------------|
| A — AgentScope runtime | bc-f18ed6a7-f1f0-56ff-af25-19e58d1e5c81 | `focus-a-agentscope-runtime.md` |
| B — Local/cloud sync | bc-e0a1ee50-28cc-5412-9f74-e77a241b325e | `focus-b-local-cloud-sync.md` |
| C — 10-year seams | bc-de79e318-a1a2-5178-b1ad-b1c4f4813858 | `focus-c-ten-year-seams.md` |

## Moves

- `docs/specs/2026-12-06-agentscope-light-runtime-architecture.md` → `internal/architecture/focus-a-agentscope-runtime.md`
- `docs/specs/2026-12-06-local-cloud-sync-consistency.md` → `internal/architecture/focus-b-local-cloud-sync.md`
- `docs/specs/2026-12-06-ten-year-evolution-seams.md` → `internal/architecture/focus-c-ten-year-seams.md`
- Created `docs/adr/` for ADR 001

## Canonical deliverables

- `/cursor/stores/bc-0c9ee273-ff33-404b-a46b-46bbfd9976e1/docs/specs/2026-12-06-huqingyutang-architecture.md`
- `/cursor/stores/bc-0c9ee273-ff33-404b-a46b-46bbfd9976e1/docs/adr/001-huqingyutang-architecture.md`

## Research gaps

- `https://gitee.com/hjtony/desktop-agent` clone failed (HTTPS auth required). Architecture still grounded in public AgentScope TS (`@agentscope-ai/agentscope`: ReAct Agent, Toolkit, MCP, event streams) and preference for light harness.
- CreateAgent / environment list not available on this worker; no linked cloud environment.

## Self-review

- No TBD/TODO left in canonical spec; open items listed as user questions.
- A/B/C recommendations aligned (no contradictions on SoT, ports, or harness weight).
- Scope stays architecture-only; no implementation.

## Follow-up — locked Q1–Q3 (2026-12-06)

User: decide three open questions from expert recommendations; do not re-ask.

| ID | Locked |
|----|--------|
| L1 | AgentScope **TypeScript** primary; Python sidecar contingency only |
| L2 | **Final-transcript** turns into Advisor API; partials UX-only; barge-in = client cancel |
| L3 | Second-tenant **hygiene-only**; no CMS until real second brand |

Also locked low-risk defaults: L4 MCP optional toggle; L5 polling for v1 catch-up.

Updated: `docs/specs/2026-12-06-huqingyutang-architecture.md`, `docs/adr/001-huqingyutang-architecture.md`.
