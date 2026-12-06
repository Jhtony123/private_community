---
name: Huqingyutang Voice Advisor v1
overview: Evolve the Guochao Now UI mock Origin repo into a light multi-tenant Advisor Runtime (Next.js web + AgentScope TS API), with Xiaozhi final-transcript voice, cloud SoT + bounded IndexedDB, MCP-shaped mock catalog tools, TenantPack hygiene, and disabled repurchase CTAs.
todos:
  - id: bootstrap-monorepo
    content: Clone Origin UI mock; reshape into pnpm monorepo (apps/web, apps/advisor-api, packages/domain, packages/catalog); shared TS config; tests/ only
    status: completed
  - id: domain-schemas
    content: Ship packages/domain v1 types — TenantPack, Session, Turn, Interaction events, ProductCard snapshots, ModelPort stub, schemaVersion
    status: completed
  - id: agentscope-spike
    content: Early AgentScope TS spike (≤0.5 day) — pin SDK, one Toolkit tool, one stream event; hard kill → escalate Python; does not block FakeRuntime/Tasks 5–8
    status: completed
  - id: tenant-pack
    content: TenantConfigPort + huqingyutang TenantPack (prompt, disclaimer, tool allowlist, catalog locator, limits)
    status: completed
  - id: catalog-tools
    content: Seed 15–30 SKU mock catalog; ProductToolsPort in-process hot path (L4); MCP/CLI optional swap toggle only
    status: completed
  - id: userdata-cloud
    content: UserDataPort cloud append-stream store (sessions/turns, clientRequestId idempotency, after_seq pull); local cache wipe is separate
    status: completed
  - id: safety-middleware
    content: Pre/post safety rails — refuse diagnosis, require tool grounding, always append disclaimer
    status: completed
  - id: agent-runtime
    content: FakeRuntime demo spine first; then AgentScope adapter behind HQYT_RUNTIME (default fake in CI)
    status: completed
  - id: interaction-api
    content: Advisor API createSession + submitTurn (final transcript/text) with SSE stream of assistant_text/product_cards/safety
    status: completed
  - id: bounded-cache
    content: Web IndexedDB projection — K=20/M=40/25–40MB; D11 offline read-only (no offline advice commits / blob queues)
    status: completed
  - id: wire-web-ui
    content: Wire Interaction client; Guochao Now fidelity; disabled CTAs; refuse submitTurn when offline (D11)
    status: completed
  - id: voiceport-xiaozhi
    content: VoicePort stub demo-complete; Xiaozhi final-transcript best-effort; partials never submitTurn; barge-in → cancel API
    status: completed
  - id: e2e-demo-docs
    content: E2e text + stub-voice → cards+disclaimer; L4 acceptance wording; HQYT_RUNTIME=fake CI; local demo docs
    status: completed
isProject: false
---

# Huqingyutang Voice Advisor v1 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship a locally runnable AI-native Web App where consumers speak or type wellness questions, get grounded Huqingyutang product advice + cards, with an extensible Advisor Runtime Slice ready for real catalog/repurchase/profiles later.

**Architecture:** Separate Next.js channel shell (Guochao Now UI + Xiaozhi VoicePort) from a Node Advisor Agent API hosting one AgentScope TypeScript ReAct agent, TenantPack isolation, safety middleware, and three MCP-shaped product tools over a mock JSON catalog. Cloud is the sole durable SoT for conversations (append streams + `clientRequestId`); browser IndexedDB is a bounded tenant-scoped projection. Xiaozhi never calls tools; AgentScope never calls Xiaozhi.

**Tech Stack:** Next.js 15 + React 19 (existing UI mock), Node/TypeScript Advisor API, `@agentscope-ai/agentscope` (TS ReAct + Toolkit), pnpm workspaces monorepo, mock catalog JSON, optional MCP stdio wrapper, IndexedDB (idb), Vitest under `tests/` only.

**Starting repo:** Evolve Origin draft UI mock [`https://origin.cursor.com/git/tony-jie/tmp-6acbd2779741c418.git`](https://origin.cursor.com/git/tony-jie/tmp-6acbd2779741c418.git) (Guochao Now home/advice mock). Prefer evolve-in-place over greenfield; if clone/auth fails, scaffold the same monorepo layout from the mock tree listed in File Map.

## Global Constraints

- **UI:** Guochao Now / 庆余新潮 tokens from `docs/brand/huqingyutang-ui-design-system.md` — ink `#121212`, lacquer `#E11D2E`, stone `#F5F2EC`; Noto Serif SC + IBM Plex Sans SC; no purple-AI / cream+terracotta / broadsheet / dark-neon.
- **Runtime:** Advisor Runtime Slice only — KEEP single ReAct + Toolkit + TenantPack + safety middleware; DROP sandboxes, skills hot-reload, Agent Team, Runtime Engine.
- **AgentScope:** TypeScript primary (`@agentscope-ai/agentscope`); **early** maturity spike (Task 2b, ≤0.5 day) with hard kill criteria; Python sidecar contingency only if spike blocked. **FakeRuntime remains the demo/CI spine** regardless of spike outcome.
- **Voice:** Final transcripts only into Advisor API; partial ASR ephemeral in VoicePort/Web; barge-in = client cancel + cooperative abort. **D10:** one live voice writer per session (one tab owns VoicePort); peer devices `pullTurns` / `after_seq` only.
- **Data:** Cloud SoT; IndexedDB caps K=20 sessions, M=40 turns, soft 25 MB / hard 40 MB, catalog 100 entries TTL 24h, **0** TTS/audio on disk; wipe **local cache** on logout / tenant switch / unsupported `cacheSchemaVersion`.
- **Offline (D11):** Network required for advice. Cached history is **read-only** offline. **No offline advice commits**, no queued mic/TTS blobs, no `submitTurn` while offline.
- **Multi-tenant:** `tenant_id` + TenantPack on every path; one live brand `huqingyutang`; no TenantConfig CMS.
- **Tools (L4 overrides product §10.2):** Product design §6 / §9 / **§10.2** “CLI/MCP only” wording is **superseded by architecture L4/D4**. Demo critical path = **in-process ProductToolsPort**; MCP/CLI prove swap only (`HQYT_PRODUCT_TOOLS=mcp` optional). Exactly `search_products` | `get_product` | `check_contraindications`.
- **Commerce:** Disabled “加入清单 / 再次回购” CTAs only — no payment.
- **Tests:** All tests under `tests/` only; docs under `docs/` (README.md root exception). CI default: `HQYT_RUNTIME=fake`.
- **Versioning:** `schemaVersion: 1` / additive `v1` everywhere; ignore-unknown on events.
- **Sync:** Polling `after_seq` for multi-device catch-up in v1 (SSE for active-client turn stream OK).

**Plan patch note (2026-12-06):** Folded review B1–B4 from `docs/reviews/2026-12-06-implementation-plan-review.md` (L4 supersede §10.2; early AgentScope spike; stub-voice e2e; D11 offline read-only) plus cheap N1–N5/N7–N9 hygiene.

## Spec anchors (read before coding)

| Doc | Role |
|-----|------|
| `/cursor/stores/bc-0c9ee273-ff33-404b-a46b-46bbfd9976e1/docs/specs/2026-12-06-huqingyutang-voice-advisor-design.md` | Product v1 scope + acceptance |
| `/cursor/stores/bc-0c9ee273-ff33-404b-a46b-46bbfd9976e1/docs/specs/2026-12-06-huqingyutang-architecture.md` | Runtime / sync / ports (L1–L5 locked) |
| `/cursor/stores/bc-0c9ee273-ff33-404b-a46b-46bbfd9976e1/docs/adr/001-huqingyutang-architecture.md` | ADR summary |
| `/cursor/stores/bc-0c9ee273-ff33-404b-a46b-46bbfd9976e1/docs/brand/huqingyutang-ui-design-system.md` | Guochao Now tokens |
| `/cursor/stores/bc-0c9ee273-ff33-404b-a46b-46bbfd9976e1/preferences.md` | Multi-tenant, AgentScope-light, bounded local |

## File Map (target monorepo)

```
huqingyutang-voice-advisor/          # evolved from tmp-6acbd2779741c418
├── package.json                     # pnpm workspaces root
├── pnpm-workspace.yaml
├── README.md
├── .gitignore                       # include tests/temp/, tests/_scratch/
├── apps/
│   ├── web/                         # Next.js channel shell (move current app/* here)
│   │   ├── app/
│   │   │   ├── layout.tsx
│   │   │   ├── page.tsx             # home + consult phases (wire real API)
│   │   │   └── globals.css          # Guochao Now tokens (keep)
│   │   ├── components/hqyt/         # PTT, product row, seal, icons
│   │   ├── lib/
│   │   │   ├── interaction-client.ts
│   │   │   ├── voice/
│   │   │   │   ├── voice-port.ts
│   │   │   │   ├── xiaozhi-adapter.ts
│   │   │   │   └── stub-voice-adapter.ts
│   │   │   └── cache/
│   │   │       ├── indexeddb.ts
│   │   │       ├── bounds.ts
│   │   │       ├── wipe.ts
│   │   │       └── online.ts          # D11 OfflineGate
│   │   └── package.json
│   └── advisor-api/                 # AgentScope host process
│       ├── src/
│       │   ├── index.ts             # HTTP server bootstrap
│       │   ├── routes/
│       │   │   ├── sessions.ts      # POST /v1/sessions
│       │   │   ├── turns.ts         # POST /v1/sessions/:id/turns (SSE)
│       │   │   └── sync.ts          # GET /v1/sessions/:id/turns?after_seq=
│       │   ├── runtime/
│       │   │   ├── agent-runtime-port.ts
│       │   │   ├── agentscope-spike.ts  # Task 2b maturity spike
│       │   │   ├── agentscope-adapter.ts
│       │   │   ├── fake-runtime.ts      # demo/CI spine
│       │   │   ├── model-port-adapter.ts
│       │   │   └── session-memory.ts
│       │   ├── safety/
│       │   │   ├── pre-filter.ts
│       │   │   └── post-filter.ts
│       │   ├── tenant/
│       │   │   ├── tenant-config-port.ts
│       │   │   └── load-pack.ts
│       │   └── userdata/
│       │       ├── user-data-port.ts
│       │       └── memory-store.ts   # v1 cloud SoT stand-in (swap DB later)
│       └── package.json
├── packages/
│   ├── domain/                      # owned forever — no vendor imports
│   │   ├── src/
│   │   │   ├── index.ts
│   │   │   ├── tenant.ts
│   │   │   ├── conversation.ts
│   │   │   ├── events.ts
│   │   │   ├── product.ts
│   │   │   └── ports.ts
│   │   └── package.json
│   └── catalog/
│       ├── src/
│       │   ├── catalog-port.ts
│       │   ├── mock-catalog-adapter.ts
│       │   ├── product-tools-port.ts
│       │   ├── in-process-tools.ts
│       │   ├── mcp-server.ts        # optional toggle
│       │   └── cli.ts               # internal argv → JSON stdout
│       ├── data/
│       │   └── huqingyutang-products.v1.json
│       └── package.json
├── tenants/
│   └── huqingyutang/
│       └── pack.v1.json
├── tests/
│   ├── unit/
│   ├── integration/
│   └── e2e/
└── docs/
    ├── guides/local-demo.md
    └── changelog.md
```

**Evolve vs greenfield:** Clone Origin → move root `app/`, `components/`, `lib/`, `globals.css` into `apps/web/` → add workspaces. Keep Guochao Now visuals; delete `lib/mock-advice.ts` only after Interaction client returns real cards. Do not redesign UI.

---

### Task 1: Bootstrap monorepo from UI mock

**Files:**
- Create: `pnpm-workspace.yaml`, root `package.json`, `apps/web/package.json`, `apps/advisor-api/package.json`, `packages/domain/package.json`, `packages/catalog/package.json`, `.gitignore`, `docs/changelog.md`
- Modify: move UI mock tree into `apps/web/`
- Test: `tests/unit/smoke/workspace.test.ts`

**Interfaces:**
- Produces: runnable `pnpm --filter @hqyt/web dev` and `pnpm --filter @hqyt/advisor-api` stubs; workspace package names `@hqyt/domain`, `@hqyt/catalog`, `@hqyt/web`, `@hqyt/advisor-api`

- [ ] **Step 1: Clone and branch**

```bash
cd /agent/repos
git clone https://origin.cursor.com/git/tony-jie/tmp-6acbd2779741c418.git huqingyutang-voice-advisor
cd huqingyutang-voice-advisor
git checkout -b cursor/huqingyutang-voice-advisor-v1-7c26
```

If Origin clone fails, scaffold an empty git repo with the same layout and copy Guochao Now files from the last known mock commit (`@76ecdf9` / tree listed in File Map).

- [ ] **Step 2: Write failing workspace smoke test**

```ts
// tests/unit/smoke/workspace.test.ts
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

describe("monorepo workspace", () => {
  it("declares all four packages", () => {
    const ws = readFileSync(resolve("pnpm-workspace.yaml"), "utf8");
    expect(ws).toContain("apps/*");
    expect(ws).toContain("packages/*");
    for (const name of ["web", "advisor-api"]) {
      const pkg = JSON.parse(
        readFileSync(resolve(`apps/${name}/package.json`), "utf8"),
      );
      expect(pkg.name).toMatch(/^@hqyt\//);
    }
    for (const name of ["domain", "catalog"]) {
      const pkg = JSON.parse(
        readFileSync(resolve(`packages/${name}/package.json`), "utf8"),
      );
      expect(pkg.name).toBe(`@hqyt/${name}`);
    }
  });
});
```

- [ ] **Step 3: Run test to verify it fails**

Run: `pnpm exec vitest run tests/unit/smoke/workspace.test.ts`  
Expected: FAIL (missing workspace files / wrong layout)

- [ ] **Step 4: Reshape repo**

```yaml
# pnpm-workspace.yaml
packages:
  - "apps/*"
  - "packages/*"
```

```json
// package.json (root)
{
  "name": "huqingyutang-voice-advisor",
  "private": true,
  "packageManager": "pnpm@9.15.0",
  "scripts": {
    "dev": "pnpm -r --parallel --filter @hqyt/web --filter @hqyt/advisor-api dev",
    "test": "vitest run",
    "typecheck": "pnpm -r typecheck"
  },
  "devDependencies": {
    "typescript": "^5.7.0",
    "vitest": "^2.1.0"
  }
}
```

Move `app/`, `components/`, `lib/`, `next.config.ts`, `tsconfig.json` into `apps/web/`. Update `apps/web/package.json` name to `@hqyt/web`. Add stub `apps/advisor-api/src/index.ts` that listens on `:8787` and returns `{ ok: true }`. Add empty `packages/domain` and `packages/catalog` with `src/index.ts` exporting a placeholder. Add `.gitignore` entries for `tests/temp/`, `tests/_scratch/`, `.next/`, `node_modules/`, `.env*`. Add root `vitest.config.ts` with `@hqyt/*` path aliases and a minimal `.env.example` (`HQYT_RUNTIME=fake`, `HQYT_PRODUCT_TOOLS=inprocess`, `TENANT_HUQINGYUTANG_MODEL_KEY=`, Xiaozhi placeholders).

- [ ] **Step 5: Run test to verify it passes**

Run: `pnpm install && pnpm test`  
Expected: PASS workspace smoke; `pnpm --filter @hqyt/web build` still succeeds with Guochao Now UI.

- [ ] **Step 6: Commit**

```bash
git add -A
git commit -m "chore: bootstrap monorepo from Guochao Now UI mock"
```

---

### Task 2: Domain schemas and ports (owned forever)

**Files:**
- Create: `packages/domain/src/{tenant,conversation,events,product,ports,index}.ts`
- Test: `tests/unit/domain/schemas.test.ts`

**Interfaces:**
- Produces:

```ts
export const SCHEMA_VERSION = 1 as const;

export type TenantId = string; // v1 live: "huqingyutang"

export interface TenantPack {
  schemaVersion: typeof SCHEMA_VERSION;
  tenantId: TenantId;
  displayName: string;
  brand: {
    systemPrompt: string;
    personaNotes: string;
    disclaimer: string;
  };
  catalog: { kind: "mock_json" | "http_api"; locator: string };
  tools: { allowlist: Array<"search_products" | "get_product" | "check_contraindications"> };
  model: { provider: string; modelName: string; secretRef: string };
  safety: {
    refuseDiagnosis: true;
    requireToolGrounding: true;
    alwaysAppendDisclaimer: true;
  };
  limits: { maxTurnsRetained: number; maxToolCallsPerTurn: number; rateClass: string };
}

export interface ProductCardSnapshot {
  id: string;
  name: string;
  benefitSummary: string;
  cautions: string[];
  benefitTags?: string[];
  suitableFor?: string[];
}

export interface TurnRecord {
  schemaVersion: typeof SCHEMA_VERSION;
  tenantId: TenantId;
  sessionId: string;
  turnId: string;
  seq: number;
  role: "user" | "assistant" | "system";
  channel: "voice" | "text";
  text: string;
  ttsText?: string;
  productCards?: ProductCardSnapshot[];
  safety?: { disclaimer: string; refused?: boolean; refusalReason?: string };
  clientRequestId: string;
  createdAt: string; // ISO
}

export type InteractionEvent =
  | { type: "assistant_text"; schemaVersion: 1; delta: string; displayText?: string; ttsText?: string }
  | { type: "product_cards"; schemaVersion: 1; cards: ProductCardSnapshot[] }
  | { type: "safety"; schemaVersion: 1; disclaimer: string; refused?: boolean; refusalReason?: string }
  | { type: "turn_done"; schemaVersion: 1; turnId: string; seq: number }
  | { type: "tool_trace"; schemaVersion: 1; debugOnly: true; traces: unknown[] };

export interface CreateSessionRequest {
  schemaVersion: 1;
  tenantId: TenantId;
  userId?: string;
}

export interface SubmitTurnRequest {
  schemaVersion: 1;
  tenantId: TenantId;
  sessionId: string;
  clientRequestId: string;
  channel: "voice" | "text";
  inputText: string; // final transcript or typed text — never partial ASR
  clientContext?: { statedConditions?: string[] };
}
```

Ports (interfaces only — no vendor imports):

```ts
export interface TenantConfigPort {
  getPack(tenantId: TenantId): Promise<TenantPack>;
}
export interface ProductToolsPort {
  searchProducts(input: { query: string; tags?: string[]; tenantId: TenantId }): Promise<ProductCardSnapshot[]>;
  getProduct(input: { id: string; tenantId: TenantId }): Promise<ProductCardSnapshot | null>;
  checkContraindications(input: {
    productIds: string[];
    conditions: string[];
    tenantId: TenantId;
  }): Promise<{ productId: string; blocked: boolean; reasons: string[] }[]>;
}
export interface UserDataPort {
  createSession(input: CreateSessionRequest): Promise<{ sessionId: string }>;
  appendTurn(turn: Omit<TurnRecord, "turnId" | "seq" | "createdAt">): Promise<TurnRecord>;
  listTurns(input: { tenantId: TenantId; sessionId: string; afterSeq: number }): Promise<TurnRecord[]>;
}
export interface AgentRuntimePort {
  runTurn(input: {
    pack: TenantPack;
    history: TurnRecord[];
    request: SubmitTurnRequest;
    tools: ProductToolsPort;
    model: ModelPort;
    signal: AbortSignal;
  }): AsyncIterable<InteractionEvent>;
}
/** Thin LLM seam — adapters call vendor SDKs; domain/runtime never import model SDKs directly. */
export interface ModelPort {
  complete(input: {
    tenantId: TenantId;
    secretRef: string;
    modelName: string;
    messages: Array<{ role: "system" | "user" | "assistant"; content: string }>;
    signal: AbortSignal;
  }): Promise<{ text: string }>;
}
export interface VoicePort {
  startListening(opts: { onPartial?: (text: string) => void; onFinal: (text: string) => void }): Promise<void>;
  stopListening(): Promise<void>;
  speak(text: string): Promise<void>;
  cancelSpeech(): Promise<void>;
  abortTurn(): Promise<void>;
}
export interface CommercePort {
  // stub only — CTAs remain disabled in v1
  isEnabled(): false;
}
// ChannelPort: Web v1 = direct Interaction client in apps/web (no separate ChannelPort impl yet; D15 foreshadow only).
// InsightsPort: do not stub — deferred (architecture §6.2 #10).
```

- [ ] **Step 1: Write failing schema test**

```ts
// tests/unit/domain/schemas.test.ts
import { describe, it, expect } from "vitest";
import { SCHEMA_VERSION, type SubmitTurnRequest } from "@hqyt/domain";

describe("domain v1", () => {
  it("pins schemaVersion to 1", () => {
    expect(SCHEMA_VERSION).toBe(1);
  });

  it("submit turn requires final inputText + clientRequestId", () => {
    const req: SubmitTurnRequest = {
      schemaVersion: 1,
      tenantId: "huqingyutang",
      sessionId: "s1",
      clientRequestId: "crid-1",
      channel: "voice",
      inputText: "最近睡眠不好，有没有调理建议？",
    };
    expect(req.inputText.length).toBeGreaterThan(0);
    expect(req.clientRequestId).toBeTruthy();
  });
});
```

- [ ] **Step 2: Run test — expect FAIL** (package not built / exports missing)

- [ ] **Step 3: Implement domain package** as in Interfaces; export from `packages/domain/src/index.ts`. Ensure `packages/domain` has zero imports of Xiaozhi, AgentScope, Next, or MCP SDKs.

- [ ] **Step 4: Run test — expect PASS**

- [ ] **Step 5: Commit**

```bash
git add packages/domain tests/unit/domain
git commit -m "feat(domain): add v1 conversation, tenant, and port schemas"
```

---

### Task 2b: Early AgentScope TS maturity spike (≤ half day)

**When:** Immediately after Task 2 (before deepening Tasks 5–6). May run in parallel with Tasks 3–4. **Does not block** FakeRuntime, UserDataPort, safety, or Interaction API work.

**Files:**
- Create: `apps/advisor-api/src/runtime/agentscope-spike.ts`, `docs/guides/agentscope-spike.md` (only if blocked or for notes)
- Modify: `apps/advisor-api/package.json` — pin `@agentscope-ai/agentscope` to an exact version
- Test: `tests/integration/runtime/agentscope-spike.test.ts` (skip in CI if no model key **and** spike marked blocked; always runnable in local spike window)

**Goal:** Prove TS SDK can (1) register at least one Toolkit tool and (2) stream at least one agent/event chunk. Hard kill if either fails within ≤0.5 day.

**Hard kill criteria (stop; escalate Python sidecar contingency; do not expand harness):**
- Cannot register Toolkit tools via the TS package, **or**
- Cannot stream events / incremental output usable for `InteractionEvent` mapping

On kill: write findings to `docs/guides/agentscope-spike.md`, leave `HQYT_RUNTIME=fake` as default forever for demo until contingency is approved. **FakeRuntime (Task 7) remains the demo spine either way.**

- [ ] **Step 1: Add pinned dependency**

```bash
pnpm --filter @hqyt/advisor-api add @agentscope-ai/agentscope@<pin-exact-version>
```

- [ ] **Step 2: Write spike script/test** that registers a noop or echo Toolkit tool and asserts one streamed event (or documented SDK equivalent). Time-box wall clock ≤ 0.5 day.

- [ ] **Step 3: Record outcome** — PASS → proceed to Task 7 agentscope adapter later; FAIL → kill checklist + `docs/guides/agentscope-spike.md` + escalate; continue Tasks 3–8 on FakeRuntime.

- [ ] **Step 4: Commit**

```bash
git add apps/advisor-api docs/guides/agentscope-spike.md tests/integration/runtime/agentscope-spike.test.ts
git commit -m "chore(runtime): AgentScope TS maturity spike (pass or kill notes)"
```

---

### Task 3: TenantPack for `huqingyutang`

**Files:**
- Create: `tenants/huqingyutang/pack.v1.json`, `apps/advisor-api/src/tenant/{tenant-config-port.ts,load-pack.ts}`
- Test: `tests/unit/tenant/load-pack.test.ts`

**Interfaces:**
- Consumes: `TenantPack`, `TenantConfigPort` from `@hqyt/domain`
- Produces: `createFileTenantConfigPort(rootDir: string): TenantConfigPort` that rejects unknown tenants

- [ ] **Step 1: Write failing test**

```ts
// tests/unit/tenant/load-pack.test.ts
import { describe, it, expect } from "vitest";
import { createFileTenantConfigPort } from "../../../apps/advisor-api/src/tenant/load-pack";

describe("TenantPack", () => {
  const port = createFileTenantConfigPort(process.cwd());

  it("loads huqingyutang pack", async () => {
    const pack = await port.getPack("huqingyutang");
    expect(pack.tenantId).toBe("huqingyutang");
    expect(pack.safety.requireToolGrounding).toBe(true);
    expect(pack.tools.allowlist).toEqual([
      "search_products",
      "get_product",
      "check_contraindications",
    ]);
    expect(pack.brand.disclaimer).toMatch(/不[能会]?替代|非诊断|仅供参考/);
  });

  it("rejects unknown tenant", async () => {
    await expect(port.getPack("other-brand")).rejects.toThrow(/unknown tenant/i);
  });
});
```

- [ ] **Step 2: Run — expect FAIL**

- [ ] **Step 3: Implement pack + loader**

```json
{
  "schemaVersion": 1,
  "tenantId": "huqingyutang",
  "displayName": "胡庆余堂",
  "brand": {
    "systemPrompt": "你是胡庆余堂消费端养生顾问。只根据工具返回的商品事实给出调理参考，不诊断疾病，不编造 SKU。语气戒欺、当代国潮、简洁可执行。",
    "personaNotes": "庆余新潮；说清楚，再听建议。",
    "disclaimer": "以上为养生参考，不能替代执业医师诊断或处方。如有不适，请线下就医。"
  },
  "catalog": {
    "kind": "mock_json",
    "locator": "packages/catalog/data/huqingyutang-products.v1.json"
  },
  "tools": {
    "allowlist": ["search_products", "get_product", "check_contraindications"]
  },
  "model": {
    "provider": "env",
    "modelName": "gpt-4o-mini",
    "secretRef": "TENANT_HUQINGYUTANG_MODEL_KEY"
  },
  "safety": {
    "refuseDiagnosis": true,
    "requireToolGrounding": true,
    "alwaysAppendDisclaimer": true
  },
  "limits": {
    "maxTurnsRetained": 40,
    "maxToolCallsPerTurn": 6,
    "rateClass": "prototype"
  }
}
```

Loader must validate `schemaVersion === 1`, path-traverse safely under `tenants/`, and never return another tenant's pack for a mismatched id.

Until Task 4 lands the full SKU file, ship an empty-array stub at `packages/catalog/data/huqingyutang-products.v1.json` (`[]`) so the pack `locator` path resolves (N12).

- [ ] **Step 4: Run — expect PASS**

- [ ] **Step 5: Commit**

```bash
git commit -am "feat(tenant): add huqingyutang TenantPack and file config port"
```

---

### Task 4: Mock catalog + ProductToolsPort (in-process hot path; MCP optional)

**Files:**
- Create: `packages/catalog/data/huqingyutang-products.v1.json` (15–30 SKUs), `packages/catalog/src/{catalog-port.ts,mock-catalog-adapter.ts,product-tools-port.ts,in-process-tools.ts,cli.ts,mcp-server.ts}`
- Test: `tests/unit/catalog/tools.test.ts`, `tests/integration/catalog/mcp-swap.test.ts`

**Interfaces:**
- Consumes: `ProductToolsPort`, `ProductCardSnapshot`, `TenantId`
- Produces: `createInProcessProductTools(catalogPath: string): ProductToolsPort`; env `HQYT_PRODUCT_TOOLS=mcp` toggles MCP wrapper using **identical** schemas
- **L4 reminder:** in-process is the demo critical path; MCP/CLI are swap proofs only (supersedes product §10.2 “CLI/MCP only”)

Mock product shape:

```ts
interface MockProduct {
  id: string;
  name: string;
  category: string;
  benefit_tags: string[];
  suitable_for: string[];
  contraindications: string[];
  usage: string;
  compatibility_notes: string;
  short_pitch: string;
}
```

Seed categories: 气血 / 睡眠 / 脾胃消化 / 关节 / 润燥 / 日常调理 — Chinese names, realistic cautions.

- [ ] **Step 1: Write failing tool tests**

```ts
// tests/unit/catalog/tools.test.ts
import { describe, it, expect } from "vitest";
import { createInProcessProductTools } from "@hqyt/catalog";

describe("product tools", () => {
  const tools = createInProcessProductTools(
    "packages/catalog/data/huqingyutang-products.v1.json",
  );

  it("search_products finds sleep-related SKUs", async () => {
    const hits = await tools.searchProducts({
      tenantId: "huqingyutang",
      query: "失眠 睡眠",
    });
    expect(hits.length).toBeGreaterThan(0);
    expect(hits[0]).toHaveProperty("id");
    expect(hits[0]).toHaveProperty("cautions");
  });

  it("get_product returns null for unknown id", async () => {
    expect(
      await tools.getProduct({ tenantId: "huqingyutang", id: "nope" }),
    ).toBeNull();
  });

  it("check_contraindications flags pregnancy when listed", async () => {
    const hits = await tools.searchProducts({
      tenantId: "huqingyutang",
      query: "气血",
    });
    const result = await tools.checkContraindications({
      tenantId: "huqingyutang",
      productIds: [hits[0].id],
      conditions: ["备孕", "妊娠"],
    });
    expect(result[0]).toHaveProperty("blocked");
  });

  it("rejects or returns empty for wrong tenantId", async () => {
    const hits = await tools.searchProducts({
      tenantId: "other-brand",
      query: "失眠",
    });
    expect(hits).toEqual([]);
  });
});
```

- [ ] **Step 2: Run — expect FAIL**

- [ ] **Step 3: Implement JSON catalog + in-process tools + CLI**

CLI (internal only — never the demo hot path):

```bash
pnpm --filter @hqyt/catalog exec tsx src/cli.ts search_products --query "失眠"
# stdout: JSON array of ProductCardSnapshot
```

MCP server (`src/mcp-server.ts`) registers the same three tools; wire only when `HQYT_PRODUCT_TOOLS=mcp`. Default hot path stays in-process (L4). Wrong-tenant calls must return `[]` / `null` / reject — no cross-tenant catalog bleed.

- [ ] **Step 4: Integration swap test** — same assertions against in-process and MCP client bindings (skip MCP if toggle off). Prove schemas match; do **not** make MCP required for demo.

- [ ] **Step 5: Commit**

```bash
git commit -am "feat(catalog): mock SKUs and MCP-shaped product tools"
```

---

### Task 5: UserDataPort — cloud SoT append streams

**Files:**
- Create: `apps/advisor-api/src/userdata/{user-data-port.ts,memory-store.ts}`
- Test: `tests/unit/userdata/append-stream.test.ts`

**Interfaces:**
- Consumes: `UserDataPort`, `TurnRecord`
- Produces: in-memory (or SQLite file) store that is the **v1 cloud SoT stand-in**; later swap to Postgres without changing callers

Rules:
- Key sessions by `(tenantId, sessionId)`
- Assign monotonic `seq` per session; server `turnId`
- Idempotent `appendTurn` on duplicate `clientRequestId` → return original turn, no double-append
- `listTurns({ afterSeq })` returns strictly greater seq (polling catch-up L5)
- **No cloud wipe API in v1** — logout/tenant-switch wipe is **local IndexedDB only** (Task 9). Cloud retention/delete remains an open owner question (architecture §11).

- [ ] **Step 1: Write failing test**

```ts
// tests/unit/userdata/append-stream.test.ts
import { describe, it, expect } from "vitest";
import { createMemoryUserDataStore } from "../../../apps/advisor-api/src/userdata/memory-store";

describe("append stream", () => {
  it("is idempotent on clientRequestId", async () => {
    const store = createMemoryUserDataStore();
    const { sessionId } = await store.createSession({
      schemaVersion: 1,
      tenantId: "huqingyutang",
    });
    const base = {
      schemaVersion: 1 as const,
      tenantId: "huqingyutang",
      sessionId,
      role: "user" as const,
      channel: "text" as const,
      text: "hello",
      clientRequestId: "same-id",
    };
    const a = await store.appendTurn(base);
    const b = await store.appendTurn(base);
    expect(b.turnId).toBe(a.turnId);
    expect(b.seq).toBe(a.seq);
    const all = await store.listTurns({
      tenantId: "huqingyutang",
      sessionId,
      afterSeq: 0,
    });
    expect(all).toHaveLength(1);
  });

  it("isolates tenants", async () => {
    const store = createMemoryUserDataStore();
    const s1 = await store.createSession({ schemaVersion: 1, tenantId: "huqingyutang" });
    await expect(
      store.listTurns({
        tenantId: "other",
        sessionId: s1.sessionId,
        afterSeq: 0,
      }),
    ).rejects.toThrow(/tenant/i);
  });
});
```

- [ ] **Step 2: Run — expect FAIL**

- [ ] **Step 3: Implement memory store** with tenant checks on every read/write.

- [ ] **Step 4: Run — expect PASS**

- [ ] **Step 5: Commit**

```bash
git commit -am "feat(userdata): cloud SoT append-stream store with idempotent turns"
```

---

### Task 6: Safety middleware

**Files:**
- Create: `apps/advisor-api/src/safety/{pre-filter.ts,post-filter.ts}`
- Test: `tests/unit/safety/rails.test.ts`

**Interfaces:**
- Produces:

```ts
function preFilter(input: {
  text: string;
  pack: TenantPack;
}): { allow: true } | { allow: false; refusalReason: string; reply: string };

function postFilter(input: {
  draftText: string;
  productCards: ProductCardSnapshot[];
  toolWasCalled: boolean;
  pack: TenantPack;
}): {
  text: string;
  productCards: ProductCardSnapshot[];
  safety: { disclaimer: string; refused?: boolean; refusalReason?: string };
};
```

Rules:
- Pre: refuse clear diagnosis / prescription asks (“我是不是得了…”, “开个药方”) with offline clinician guidance.
- Post: if advice names SKUs / benefits but `toolWasCalled === false` or cards empty when claims present → strip claims / refuse.
- Post: always append `pack.brand.disclaimer` (do not duplicate if already present).

- [ ] **Step 1: Write failing tests** covering refuse diagnosis, grounding strip, disclaimer append.

- [ ] **Step 2: Run — expect FAIL**

- [ ] **Step 3: Implement filters** (keyword + simple heuristics OK for v1; keep pure functions for tests).

- [ ] **Step 4: Run — expect PASS**

- [ ] **Step 5: Commit**

```bash
git commit -am "feat(safety): pre/post grounding and disclaimer rails"
```

---

### Task 7: AgentRuntimePort — FakeRuntime spine + AgentScope adapter

**Prerequisite:** Task 2b spike outcome known (pass or kill notes). **Do not re-spike here.**

**Files:**
- Create: `apps/advisor-api/src/runtime/{agent-runtime-port.ts,agentscope-adapter.ts,session-memory.ts,fake-runtime.ts,model-port-adapter.ts}`
- Test: `tests/integration/runtime/react-tools.test.ts`
- KEEP/DROP gate: refuse adding sandbox / skills / Agent Team deps; keep `@agentscope-ai/agentscope` pinned from Task 2b

**Interfaces:**
- Consumes: `AgentRuntimePort`, `ProductToolsPort`, `ModelPort`, `TenantPack` — **not** safety filters (those belong in Task 8 pipeline)
- Produces: `createFakeRuntime(): AgentRuntimePort` (**demo/CI spine**) and, if Task 2b passed, `createAgentScopeRuntime(model: ModelPort): AgentRuntimePort`

Fake runtime behavior for CI (no model key):
1. Call `search_products` with user text
2. Emit `product_cards`
3. Emit `assistant_text` grounded on hit names + short pitch
4. Emit `turn_done` (disclaimer/`safety` applied by Task 8 postFilter — FakeRuntime may emit a placeholder `safety` for standalone tests)

Real adapter (only if Task 2b passed):
- Single ReAct agent; register only allowlisted tools from pack
- LLM calls **only** via `ModelPort` adapter (no direct model SDK import in runtime core)
- Map Toolkit results → `InteractionEvent` stream
- Honor `AbortSignal` for barge-in cancel
- Prefer `display_text` + short `tts_text` when advice is long
- Never import Xiaozhi
- Feature-flag `HQYT_RUNTIME=agentscope|fake` — **default `fake` in CI**; `agentscope` only when `TENANT_HUQINGYUTANG_MODEL_KEY` set and spike passed

- [ ] **Step 1: Write integration test against FakeRuntime** (no API key required)

```ts
// tests/integration/runtime/react-tools.test.ts
import { describe, it, expect } from "vitest";
import { createFakeRuntime } from "../../../apps/advisor-api/src/runtime/fake-runtime";
import { createInProcessProductTools } from "@hqyt/catalog";
import { createFileTenantConfigPort } from "../../../apps/advisor-api/src/tenant/load-pack";

describe("advisor runtime", () => {
  it("streams grounded cards for a sleep question", async () => {
    const pack = await createFileTenantConfigPort(process.cwd()).getPack("huqingyutang");
    const tools = createInProcessProductTools(pack.catalog.locator);
    const runtime = createFakeRuntime();
    const events = [];
    for await (const ev of runtime.runTurn({
      pack,
      history: [],
      tools,
      model: { async complete() { return { text: "" }; } },
      signal: new AbortController().signal,
      request: {
        schemaVersion: 1,
        tenantId: "huqingyutang",
        sessionId: "s",
        clientRequestId: "c1",
        channel: "text",
        inputText: "最近总失眠，有什么调理参考？",
      },
    })) {
      events.push(ev);
    }
    expect(events.some((e) => e.type === "product_cards")).toBe(true);
    expect(events.at(-1)?.type).toBe("turn_done");
  });
});
```

- [ ] **Step 2: Run — expect FAIL**

- [ ] **Step 3: Implement FakeRuntime + session memory ring** (max `pack.limits.maxTurnsRetained`) — this is the **demo spine**.

- [ ] **Step 4: Run FakeRuntime tests — expect PASS**

- [ ] **Step 5: Implement AgentScope adapter** (skip / stub throw if Task 2b killed) via `ModelPort`; wire `HQYT_RUNTIME`.

- [ ] **Step 6: Commit**

```bash
git commit -am "feat(runtime): AgentRuntimePort with FakeRuntime spine + optional AgentScope adapter"
```

---

### Task 8: Interaction API (sessions + turns + sync)

**Files:**
- Create: `apps/advisor-api/src/index.ts`, `apps/advisor-api/src/routes/{sessions,turns,sync}.ts`
- Test: `tests/integration/api/turn-flow.test.ts`

**Interfaces:**
- `POST /v1/sessions` → `{ schemaVersion:1, sessionId, tenantId }`
- `POST /v1/sessions/:sessionId/turns` body = `SubmitTurnRequest` → SSE `text/event-stream` of `InteractionEvent`
- `GET /v1/sessions/:sessionId/turns?tenantId=&after_seq=` → `{ turns: TurnRecord[] }`
- `POST /v1/sessions/:sessionId/cancel` → cooperative abort of in-flight turn
- Persist user + assistant turns via UserDataPort; assistant turn includes product card snapshots

Headers: require `x-tenant-id` matching body `tenantId`.

- [ ] **Step 1: Write failing API test** using undici/fetch against `createApp()` (no listen needed).

```ts
it("text turn returns cards + disclaimer", async () => {
  const app = createApp({ runtime: "fake" });
  const session = await app.request("/v1/sessions", {
    method: "POST",
    headers: { "content-type": "application/json", "x-tenant-id": "huqingyutang" },
    body: JSON.stringify({ schemaVersion: 1, tenantId: "huqingyutang" }),
  });
  const { sessionId } = await session.json();
  const res = await app.request(`/v1/sessions/${sessionId}/turns`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-tenant-id": "huqingyutang" },
    body: JSON.stringify({
      schemaVersion: 1,
      tenantId: "huqingyutang",
      sessionId,
      clientRequestId: "cr-1",
      channel: "text",
      inputText: "想调理脾胃",
    }),
  });
  expect(res.headers.get("content-type")).toMatch(/text\/event-stream/);
  const body = await res.text();
  expect(body).toMatch(/product_cards/);
  expect(body).toMatch(/safety/);
});
```

- [ ] **Step 2: Run — expect FAIL**

- [ ] **Step 3: Implement HTTP server** (Node `http` or Hono). Pipeline: load pack → preFilter → runtime.runTurn → postFilter on completed draft → append turns → SSE. On preFilter refuse: still stream `assistant_text` + `safety` + `turn_done` without tools. Emit structured logs with `tenantId`, `sessionId`, `turnId`, `clientRequestId` (architecture §7 minimum; no full OTel).

- [ ] **Step 4: Run — expect PASS**

- [ ] **Step 5: Commit**

```bash
git commit -am "feat(api): Interaction API sessions, SSE turns, after_seq sync"
```

---

### Task 9: Bounded IndexedDB working cache (+ D11 offline read-only)

**Files:**
- Create: `apps/web/lib/cache/{bounds.ts,indexeddb.ts,wipe.ts,online.ts}`
- Test: `tests/unit/cache/bounds.test.ts`, `tests/unit/cache/offline-readonly.test.ts` (pure eviction + offline policy; jsdom optional for idb wrapper)

**Interfaces:**

```ts
export const CACHE_SCHEMA_VERSION = 1;
export const CACHE_CAPS = {
  maxSessions: 20,
  maxTurnsPerSession: 40,
  softBytes: 25 * 1024 * 1024,
  hardBytes: 40 * 1024 * 1024,
  catalogMaxEntries: 100,
  catalogTtlMs: 24 * 60 * 60 * 1000,
} as const;

export interface CacheMeta {
  tenantId: string;
  userId?: string;
  cacheSchemaVersion: number;
  lastSyncAt?: string;
}

// Never persist: mic blobs, TTS audio, secrets, other tenants, tool_trace
// D11: when navigator.onLine === false (or injected OfflineGate), cache is read-only projection —
// no submitTurn, no voice commit, no queue of mic/TTS blobs for later upload.
```

Eviction order on pressure: catalog hits → closed session turns → oldest session summaries → older active turns (keep newest ~10).

Wipe on: logout, tenant switch, `cacheSchemaVersion` mismatch (**local partition only** — does not delete cloud history).

- [ ] **Step 1: Write failing eviction tests** for K/M caps and wipe triggers.

- [ ] **Step 2: Write failing D11 test** — `assertCanMutateAdvice({ online: false })` throws / returns `{ allowed: false, reason: "offline_readonly" }`; online true allows mutate. Assert helpers never enqueue audio blobs.

- [ ] **Step 3: Run — expect FAIL**

- [ ] **Step 4: Implement pure `applyBounds()` + `IndexedDbCache` + `OfflineGate` keyed by `tenantId`.

- [ ] **Step 5: Run — expect PASS**

- [ ] **Step 6: Commit**

```bash
git commit -am "feat(web): bounded IndexedDB projection with D11 offline read-only gate"
```

---

### Task 10: Wire Guochao Now Web UI to Interaction API

**Files:**
- Modify: `apps/web/app/page.tsx`, `apps/web/lib/mock-advice.ts` (delete after cutover)
- Create: `apps/web/lib/interaction-client.ts`, split presentational pieces into `apps/web/components/hqyt/{ptt,product-row,advice-panel}.tsx` if page is unwieldy
- Test: `tests/unit/web/interaction-client.test.ts`

**Interfaces:**
- Consumes: SSE events from Task 8; cache + OfflineGate from Task 9
- Produces: UI phases `home | listening | processing | advice` driven by real session/turn; keep microcopy from design system (把身体的信号，说给庆余 / 点击说话 / 庆余整理中… / 建议已备好)
- Disabled CTAs remain `aria-disabled` “加入清单 · 即将开放” / “再次回购 · 即将开放”
- **D11:** when offline, disable PTT + text submit; show cached history only; never call `submitTurn` or queue voice blobs
- **D10:** this tab is the single live voice writer when VoicePort is active; peers use `pullTurns` only

- [ ] **Step 1: Write failing client unit test** — parse SSE fixtures into UI state reducer; assert offline gate refuses `submitTurn`; assert disabled CTAs expose `aria-disabled="true"`.

- [ ] **Step 2: Run — expect FAIL**

- [ ] **Step 3: Implement `InteractionClient`**

```ts
export function createInteractionClient(baseUrl: string) {
  return {
    async createSession(tenantId: string) { /* POST /v1/sessions */ },
    async *submitTurn(req: SubmitTurnRequest) {
      /* throw if OfflineGate says offline — D11; else POST SSE */
    },
    async pullTurns(sessionId: string, tenantId: string, afterSeq: number) { /* GET */ },
    async cancel(sessionId: string, tenantId: string) { /* POST cancel */ },
  };
}
```

- [ ] **Step 4: Replace timer-based `buildAdvice` path** in `page.tsx` with client calls. Text fallback input stays first-class. On advice: project turns into IndexedDB; render product rows from `product_cards` events; show disclaimer from `safety`. Wire offline UI: read-only history, disabled PTT/submit.

- [ ] **Step 5: Run client tests — expect PASS** (including CTA `aria-disabled` + offline refuse).

- [ ] **Step 6: Guochao Now fidelity checklist** (manual or screenshot):
  - Home budget: 戒欺 seal-meta + 胡庆余堂 hero + support 「国潮新声，戒欺问养——说清楚，再听建议。」 + PTT
  - Advice: lacquer-bar product rows + jade benefit chips + disclaimer near answer
  - Motions M1 enter / M2 PTT pulse / M3 advice reveal present
  - Ban-list regression: no purple-AI, cream+terracotta, broadsheet, dark-neon

- [ ] **Step 7: Commit**

```bash
git commit -am "feat(web): wire Guochao Now UI to Interaction API with offline gate"
```

---

### Task 11: VoicePort + Xiaozhi (final transcript only)

**Files:**
- Create: `apps/web/lib/voice/{voice-port.ts,stub-voice-adapter.ts,xiaozhi-adapter.ts}`
- Test: `tests/unit/voice/voice-port.test.ts`
- Env: `NEXT_PUBLIC_VOICE_ADAPTER=stub|xiaozhi`; Xiaozhi credentials from owner when available (open dependency)

**Interfaces:**
- Consumes: `VoicePort` from domain (or web-local mirror of the interface); InteractionClient cancel route
- Produces: **stub demo-complete** path that resolves a final transcript after simulated listen; Xiaozhi adapter (**credential best-effort**) that:
  1. Streams partials only to UI listening state (`onPartial`) — **never** calls `submitTurn` / Interaction API
  2. Calls `onFinal` once → `submitTurn({ channel: "voice", inputText: final })` (only when online — D11)
  3. `speak(ttsText || displayText)` after `turn_done`
  4. Barge-in / second PTT → `cancelSpeech()` + `abortTurn()` + `POST /v1/sessions/:id/cancel`

Demo gate = **stub-complete**. Xiaozhi without creds throws `VoiceCredentialsMissingError` — not a v1 blocker.

- [ ] **Step 1: Write failing tests** for: stub final-only emission; `onPartial` never invokes `submitTurn`; cancel aborts in-flight speak and hits cancel API; offline listen refuses commit.

- [ ] **Step 2: Implement stub adapter** (default for local demo / CI without Xiaozhi creds).

- [ ] **Step 3: Implement Xiaozhi adapter skeleton** behind feature flag; document required env vars in `docs/guides/local-demo.md`. Credential-gated methods throw `VoiceCredentialsMissingError`.

- [ ] **Step 4: Hook PTT** — press starts listen; final triggers processing; advice triggers TTS; second press during speak = barge-in cancel chain above.

- [ ] **Step 5: Commit**

```bash
git commit -am "feat(voice): VoicePort stub demo-complete + Xiaozhi final-transcript adapter"
```

---

### Task 12: End-to-end demo, acceptance, docs

**Files:**
- Create: `tests/e2e/speak-retrieve-advise.test.ts`, `docs/guides/local-demo.md`, update `docs/changelog.md`, root `README.md`
- Modify: root scripts for one-command demo

**Acceptance mapping (product §10, with L4 supersede):**

| Criterion | Proof |
|-----------|-------|
| Text + voice return advice + cards (§10.1) | e2e **text** path **and** e2e **stub-voice** path (simulated final → cards + disclaimer). Xiaozhi live path = credential best-effort, not CI gate |
| Product lookup via ProductToolsPort (§10.2 **as overridden by L4**) | In-process hot path unit/integration + TenantPack locator; MCP toggle proves swap only — **not** demo-critical |
| Safety + disclaimer; refuse medical overreach | safety unit + API refuse case |
| Disabled repurchase/list CTAs | web assertion / e2e `aria-disabled` selector |
| Local demo end-to-end | `docs/guides/local-demo.md` + `pnpm dev` with stub voice + `HQYT_RUNTIME=fake` |
| Offline read-only (D11) | e2e or client test: offline → cached history readable; PTT/submit blocked; no blob queue |

- [ ] **Step 1: Write e2e tests** covering:
  1. create session → **text** turn → cards + disclaimer → refuse diagnosis ask → `after_seq` pull
  2. **stub-voice** path: simulate VoicePort `onFinal` → processing → `product_cards` + `safety` disclaimer (B3 — required; not paper-only)
  3. offline: with cached turns, assert read-only UI / refused submit (B4)

- [ ] **Step 2: Run full suite**

```bash
HQYT_RUNTIME=fake pnpm test && pnpm --filter @hqyt/web build
```

Expected: all green. Optional KEEP/DROP note in CI/docs: no sandbox/skills/team packages in lockfile allowlist.

- [ ] **Step 3: Write local demo guide**

```markdown
# Local demo
1. pnpm install
2. cp .env.example .env  # optional model + xiaozhi keys
3. HQYT_RUNTIME=fake pnpm dev  # web :3000, advisor-api :8787 — FakeRuntime + stub voice default
4. Open home → type **or** PTT (stub) → see advice + product rows + disclaimer
5. Product tools default in-process (L4); set HQYT_PRODUCT_TOOLS=mcp only to prove swap
6. Xiaozhi adapter is best-effort when credentials exist; stub path is demo-complete
7. Offline: cached history readable; no new advice commits
```

- [ ] **Step 4: Changelog entry** for v1 implementation start/complete milestones + plan-review B1–B4 patch note.

- [ ] **Step 5: Commit + push branch**

```bash
git add -A
git commit -m "docs: local demo guide and v1 acceptance e2e (stub-voice + D11)"
git push -u origin cursor/huqingyutang-voice-advisor-v1-7c26
```

Open PR against the Origin repo default branch when push succeeds.

---

## Self-review (spec coverage)

| Spec / ADR item | Task |
|-----------------|------|
| Approach A voice advisor Web shell | 10–12 |
| Guochao Now UI | 1, 10 (preserve mock; M1–M3 + ban-list) |
| Advisor Runtime Slice + KEEP/DROP | 2b, 7–8 |
| AgentScope TS (L1) | **2b early spike** + 7 adapter |
| Final-transcript voice (L2) | 11 |
| TenantPack hygiene-only (L3) | 3 |
| In-process tools + optional MCP (**L4 supersedes product §10.2**) | 4, 12 acceptance |
| after_seq polling (L5) | 5, 8 |
| Cloud SoT + bounded cache caps (D8/D12) | 5, 9 |
| Single live voice writer (D10) | 10–11 (peers pullTurns only) |
| Offline read-only / no offline advice commits (**D11**) | 9, 10, 12 |
| Three product tools + mock 15–30 SKUs | 4 |
| Safety rails + disclaimer | 6 (applied in Task 8 pipeline) |
| Disabled commerce CTAs | 10, 12 |
| Named ports / domain ownership (+ ModelPort stub) | 2 |
| Stub-voice e2e acceptance (§10.1) | 11–12 |
| Tests only under `tests/` | all tasks |
| Open deps (Xiaozhi creds, brand facts) | 11 stub path; Xiaozhi best-effort; catalog mock until owner facts |

**Review patches applied:** B1 (L4 vs §10.2), B2 (Task 2b early spike), B3 (stub-voice e2e), B4 (D11 in 9/10/12); cheap N1–N5/N7–N9.

**Placeholder scan:** none intentional — Xiaozhi credential gap is an explicit stub adapter path, not a deferred step.

**Type consistency:** `SubmitTurnRequest`, `InteractionEvent`, `ProductCardSnapshot`, `TenantPack`, `ModelPort`, and port names are defined in Task 2 and reused unchanged later. `AgentRuntimePort.runTurn` includes `model: ModelPort`.

## Out of scope (do not implement in this plan)

- Real payment / enabled cart
- WeChat mini-program shell
- TenantConfig CMS / second live brand
- Offline advice commits / voice blob queues / CRDT (**D11** — read-only cache only)
- Multi-device **live multi-writer** voice (**D10** — one writer; peers catch up read-only)
- Partial ASR into Advisor API
- Full AgentScope Runtime / sandboxes / skills / Agent Team
- Personal health records / OEM insights / InsightsPort durable export
- Python sidecar (unless **Task 2b** spike is blocked — escalate before building)

## Execution handoff

Plan patched (approve-with-changes B1–B4) and saved to `/cursor/stores/bc-0c9ee273-ff33-404b-a46b-46bbfd9976e1/plans/huqingyutang-voice-advisor.plan.md`.

**Two execution options (after user OK on patches):**

1. **Subagent-Driven (recommended)** — fresh subagent per task, review between tasks (`superpowers:subagent-driven-development`)
2. **Inline Execution** — execute in-session with checkpoints (`superpowers:executing-plans`)

Which approach?
