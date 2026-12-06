# Huqingyutang AI Native Voice Advisor — Design Spec

Date: 2026-12-06 (Asia/Shanghai)  
Status: Draft for user review  
Project: private_community

## 1. Problem

Public-domain retail traffic, repurchase, and conversion are getting harder. Brands want to pull customers into a private domain and raise repurchase with value-added service. Traditional WeChat-group + mini-program private domain still depends on large human teams for outreach and is inefficient.

## 2. Goal (v1)

Ship an **AI-native Web App prototype** for **end consumers** of **Huqingyutang** health products. Primary job: **voice wellness / product consultation**.

Success criterion for v1: **architecture is clear and extensible** — can later swap in a real catalog, repurchase/checkout, and user profiles without rewriting the core flow.

## 3. Non-goals (v1)

- Real payment / checkout
- WeChat group operations or human CSR tooling
- Operator-facing admin CLI
- OEM / new-product insight pipelines
- Store guide / dealer apps
- Full personal health records

## 4. Users and primary action

| Item | Decision |
|------|----------|
| Primary user | End consumer |
| Primary action | Voice consultation / wellness advisor |
| Delivery | Web App prototype |
| Brand catalog | Huqingyutang health products (mock data in v1) |

## 5. Approach

**Approach A — Voice advisor Web shell (chosen)**

- Web App + Xiaozhi voice SDK + Advisor Agent API
- Product data via internal CLI / MCP against a mock catalog
- Prove “speak → retrieve → advise” end-to-end; keep swap points for real data and repurchase

Rejected for v1:

- **B** (MCP/CLI-first, thin UI later) — cleaner data layer but delays a demoable experience
- **C** (full private-domain loop with profiles, promos, repurchase) — too broad for first slice

## 6. Architecture

```
[Web App]
  Xiaozhi voice SDK ↔ conversation UI
         ↓
[Advisor Agent API]
  session + safety rails (non-medical disclaimer)
         ↓
[Product Tools]
  MCP adapter ↔ CLI (search / get / contraindications)
         ↓
[Mock Catalog]
  Huqingyutang supplement JSON (swappable for real API)
```

**Principles**

1. Voice, agent, and product tools are decoupled.
2. Swapping the catalog only changes the catalog adapter.
3. Users never see the CLI; it is an internal tool chain only.

## 7. Core UX flow

1. Open Web App → Huqingyutang advisor home + push-to-talk.
2. Ask by voice (or text) → Xiaozhi ASR → Advisor Agent.
3. Agent calls product tools → returns advice copy + product cards (name, benefit summary, cautions).
4. Xiaozhi TTS plays the advice; UI shows text + cards in sync.
5. Footer shows disabled “Add to list / Repurchase” affordances as future extension points.

Every reply includes a disclaimer: wellness reference only, not a medical diagnosis.

## 8. Data model and tools

### Mock product fields

- `id`, `name`, `category`
- `benefit_tags`, `suitable_for`, `contraindications`
- `usage`, `compatibility_notes`, `short_pitch`

### Internal CLI / MCP tools

| Tool | Purpose |
|------|---------|
| `search_products` | Query by symptom, tag, or keyword |
| `get_product` | Fetch one SKU by id |
| `check_contraindications` | Screen advice against stated conditions / meds |

### Seed catalog

About **15–30** mock SKUs covering common scenarios (qi/tonics, sleep, digestion, joints, etc.).

### Safety

- Answers must be grounded in tool results (no free invention of product facts).
- Out-of-scope medical diagnosis requests are refused with offline consultation guidance.

## 9. Tech stack (v1)

| Layer | Choice |
|-------|--------|
| Web | Next.js |
| Agent API | Node / TypeScript |
| Catalog | JSON mock + CLI + MCP adapter |
| Voice | Existing Xiaozhi SDK / API (embed directly) |
| Tests | Under `tests/` only |

## 10. Acceptance criteria (v1)

1. Text and voice questions both return advice + product cards.
2. Product lookup goes only through CLI/MCP; mock catalog is swappable without rewriting the agent surface.
3. Safety rails and disclaimer are present; medical overreach is refused.
4. Disabled repurchase / list CTAs are visible as extension hooks.
5. Demo runs locally end-to-end.

## 11. Extension points (post-v1)

- Real product API behind the same tool interface
- Enabled repurchase / cart
- User profile and personalized regimens
- Operator CLI / MCP for imports and campaigns
- WeChat / mini-program shell
- Insights for OEM and new SKUs from private-domain data

## 12. Open dependencies

- Xiaozhi SDK credentials and integration docs from the owner when implementation starts
- Brand tone / official product facts when replacing mock data

## 13. Decisions log

| Decision | Choice |
|----------|--------|
| Primary user | End consumer |
| Primary action | Voice wellness advisor |
| Voice | Existing Xiaozhi SDK/API |
| Catalog | Mock data first |
| Surface | Web App |
| CLI role | Internal tool chain only |
| Success bar | Extensible architecture |
| Approach | A — Voice advisor Web shell |
