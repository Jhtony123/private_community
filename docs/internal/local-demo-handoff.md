---
cursor:
  subagentId: "bc-136aba44-1fa8-50eb-aa92-64b20c1a4535"
---

# Local demo handoff — Huqingyutang Voice Advisor v1

## Outcome
Local demo implemented and pushed on Origin draft repo.

- **Repo:** `https://origin.cursor.com/git/tony-jie/tmp-6acbd2779741c418.git`
- **Branch:** `cursor/huqingyutang-voice-advisor-v1-4535`
- **Commit:** `18db82b`
- **Tests:** 33/33 pass with `HQYT_RUNTIME=fake`
- **Web build:** OK
- **AgentScope spike:** blocked (see repo `docs/guides/agentscope-spike.md`); FakeRuntime is demo spine

## How to run
See `/agent/repos/huqingyutang-voice-advisor/docs/guides/local-demo.md` (also in repo).

```bash
cd /agent/repos/huqingyutang-voice-advisor
pnpm install
HQYT_RUNTIME=fake pnpm dev
# web :3000, api :8787
```

## Screenshots
- `/cursor/stores/bc-0c9ee273-ff33-404b-a46b-46bbfd9976e1/media/local-demo/home.png`
- `/cursor/stores/bc-0c9ee273-ff33-404b-a46b-46bbfd9976e1/media/local-demo/advice.png`

## Plan todos
All plan frontmatter todos marked `completed` in  
`/cursor/stores/bc-0c9ee273-ff33-404b-a46b-46bbfd9976e1/plans/huqingyutang-voice-advisor.plan.md`

## Try Live
Worker desktop: `[Try Live](bc-136aba44-1fa8-50eb-aa92-64b20c1a4535#desktop)` — API+web should be running on this VM.
