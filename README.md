# 胡庆余堂 · Voice Advisor v1

Local demo of the Huqingyutang Guochao Now voice wellness advisor: speak or type → grounded product advice + cards + disclaimer.

## Quick start

See **[docs/guides/local-demo.md](docs/guides/local-demo.md)**.

```bash
pnpm install
HQYT_RUNTIME=fake pnpm dev
```

- Web http://127.0.0.1:3000  
- API http://127.0.0.1:8787  

## Workspace

| Package | Role |
|---------|------|
| `@hqyt/web` | Next.js Guochao Now channel shell |
| `@hqyt/advisor-api` | Advisor Interaction API + FakeRuntime |
| `@hqyt/domain` | Owned v1 schemas & ports |
| `@hqyt/catalog` | Mock SKUs + ProductToolsPort |

## Tests

```bash
HQYT_RUNTIME=fake pnpm test
```

All tests live under `tests/` only.
