# Local demo — Huqingyutang Voice Advisor v1

## Prerequisites

- Node 22+
- pnpm 9.15+

## Run

```bash
pnpm install
cp .env.example .env   # optional model + xiaozhi keys
HQYT_RUNTIME=fake pnpm dev
```

- Web: http://127.0.0.1:3000
- Advisor API: http://127.0.0.1:8787

Defaults: **FakeRuntime** + **stub voice** + **in-process product tools** (L4).

## Try it

1. Open home → brand 胡庆余堂 + 戒欺 seal + PTT.
2. Type a question **or** click 点击说话 (stub listens → final transcript).
3. See advice paragraphs + product rows + disclaimer.
4. CTAs stay disabled (`加入清单 / 再次回购 · 即将开放`).
5. Offline: cached history readable; PTT/submit blocked; no advice commits.

## Env knobs

| Var | Default | Notes |
|-----|---------|-------|
| `HQYT_RUNTIME` | `fake` | Demo/CI spine. `agentscope` only if spike passed + model key |
| `HQYT_PRODUCT_TOOLS` | `inprocess` | Set `mcp` only to prove schema swap |
| `NEXT_PUBLIC_ADVISOR_API_URL` | `http://127.0.0.1:8787` | Web → API |
| `NEXT_PUBLIC_VOICE_ADAPTER` | `stub` | `xiaozhi` needs credentials |
| `TENANT_HUQINGYUTANG_MODEL_KEY` | empty | Optional real LLM |
| `XIAOZHI_APP_ID` / `XIAOZHI_APP_SECRET` | empty | Best-effort; stub is demo-complete |

## Tests

```bash
HQYT_RUNTIME=fake pnpm test
pnpm --filter @hqyt/web build
```

## Notes

- Xiaozhi live ASR is credential best-effort; stub path is acceptance-complete.
- Product tools hot path is in-process (architecture L4 supersedes product §10.2 “CLI/MCP only”).
- AgentScope TS spike notes: [agentscope-spike.md](./agentscope-spike.md).
