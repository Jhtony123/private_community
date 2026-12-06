# Local / Cloud Data + Multi-Device Sync Consistency

Date: 2026-12-06  
Status: Draft for user approval (architecture decision)  
Project: private_community · Huqingyutang voice advisor  
Focus: **B — local/cloud data model and multi-device sync**  
Constraint: user data = **local cache + cloud**; local **must not grow unboundedly**

Related: `docs/specs/2026-12-06-huqingyutang-voice-advisor-design.md`, `preferences.md`

---

## Recommendation (approve / reject)

**v1 decision: Cloud is the sole source of truth for durable user data. The browser holds a bounded, tenant-scoped working cache. Sync is server-authoritative append streams for conversations — not CRDT, not last-write-wins on transcripts.**

| Layer | Role |
|-------|------|
| Cloud (authoritative) | Auth, tenant membership, conversation/session history, advice transcripts + cited product snapshots, future profile / regimen / cart |
| Local cache (derived) | Recent sessions, last N turns of active session, product-card snapshots already shown, UI prefs |
| Ephemeral (never durable locally) | Live ASR partials, TTS audio buffers, in-flight agent tool traces, raw voice blobs |

**Later (profiles / carts):** keep cloud authoritative; add versioned documents with optimistic UI and **last-write-wins on whole documents** (or field-level LWW for prefs). Introduce CRDT only if a concrete concurrent-edit product need appears (unlikely for this consumer advisor).

This maximizes extensibility, keeps local storage bounded, and matches a Web App that already depends on network for Xiaozhi voice.

---

## 1. Source of truth model

### 1.1 Classification

| Data class | Examples | Source of truth | Local | Rationale |
|------------|----------|-----------------|-------|-----------|
| Identity & tenancy | Auth session, tenant membership, roles | **Cloud** | Cache opaque session token + tenant id only; refresh from cloud | Security + multi-tenant isolation |
| Conversation history | Voice/text turns, session metadata | **Cloud** (append-only log) | Cache recent sessions + active window | Multi-device continuity; transcripts are durable product value |
| Advice artifacts | Final advice text, cited product cards (snapshot) | **Cloud** (immutable per turn) | Cache for UI re-render of recent turns | Citations must survive catalog changes |
| Live voice media | ASR partials, TTS chunks, mic stream | **Ephemeral** | Memory only; discard when turn completes | Large, sensitive, not reusable as SoT |
| Catalog | Mock SKUs now; real API later | **Catalog service** (not user data) | Short TTL read-through cache of search results already shown | Not user-owned; unbounded catalog must not fill device |
| Future profile / prefs | Health tags user opts in, tone prefs | **Cloud** document | Cache last-known doc + etag | Personalization must follow the user across devices |
| Future regimen lists | Saved product lists | **Cloud** | Cache list headers + open list | Same as profile |
| Future cart / repurchase intent | Cart lines, buy-again | **Cloud** | Optimistic local overlay until ack | Money-adjacent; conflict must resolve server-side |

### 1.2 Invariants

1. **Cloud wins for durability.** If local and cloud disagree after reconnect, cloud state is applied; local optimistic overlays are reconciled or dropped.
2. **Local is a projection**, never a second ledger. No “offline-first sync engine” in v1.
3. **Append-only conversations.** Turns are created with server-assigned ids and monotonic sequence; clients do not rewrite history (corrections = new turns or explicit server edits).
4. **Product citations are snapshots.** Persist the card payload shown at advice time so later catalog edits do not rewrite past advice.
5. **Tenant id is on every durable record and every cache key.** Cross-tenant local bleed is a hard failure.

### 1.3 What lives where (v1 sketch)

```
Cloud DB
  tenants, memberships
  users (auth provider subject)
  sessions[] → turns[] (role, text, advice, product_snapshots[], created_at, seq)
  (later) profiles, regimens, carts

Browser (IndexedDB / Cache API — bounded)
  meta: { userId, tenantId, cacheSchemaVersion, lastSyncAt }
  sessionIndex: last K session summaries
  turnWindow: last M turns for active + recently opened sessions
  catalogHitCache: short-TTL entries for ids already displayed

Memory only
  mic / ASR / TTS / agent streaming state
```

---

## 2. Cache boundedness policy

Local must stay a **working set**, not an archive.

### 2.1 Hard caps (v1 defaults — tune later with telemetry)

| Resource | Cap | Eviction |
|----------|-----|----------|
| Session index | **K = 20** most-recent sessions (by `updated_at`) | Drop oldest summaries; cloud retains full history |
| Turns per cached session | **M = 40** most-recent turns | Drop older turns from device; fetch on scroll-up / open |
| Total IndexedDB budget | Soft **25 MB**, hard **40 MB** | Global LRU across sessions; then refuse new cache writes and rely on network |
| Catalog hit cache | **100** entries, **TTL 24h** | LRU + TTL; never pin entire catalog |
| Auth / session token | Single current session | Cleared on logout / tenant switch |
| Advice media (if any cached audio) | **0 in v1** | Do not cache TTS audio on disk |

### 2.2 TTL

| Item | TTL | Notes |
|------|-----|-------|
| Session summaries | Until evicted by K-cap or logout | Refresh on focus / reconnect |
| Turn window | Until evicted by M-cap or logout | Revalidate with `since_seq` on reconnect |
| Catalog hits | 24h | Mock catalog is static; still TTL so real API swap is safe |
| Profile / prefs (later) | Until etag mismatch | Always revalidate on app start |
| Auth tokens | Per provider expiry | Never extend locally beyond cloud grant |

### 2.3 Eviction order

On pressure (quota exceeded or approaching hard budget):

1. Catalog hit cache  
2. Closed sessions’ turn windows (keep summaries)  
3. Oldest session summaries  
4. Active session older turns (keep last ~10 for UX continuity)

Always keep: current tenant/user meta, auth token, active session’s newest turns.

### 2.4 Never cache locally

- Other tenants’ data  
- Raw microphone recordings / full voice blobs  
- Server secrets, tool credentials, MCP/CLI internals  
- Full catalog dumps  
- Payment credentials (future)  
- Health data the user has not explicitly saved to profile (future) — transient chat mentions stay in conversation turns under cloud policy, not a separate local health store  

### 2.5 Lifecycle hooks

| Event | Local action |
|-------|--------------|
| Logout | Wipe entire app cache for that origin partition |
| Tenant switch | Wipe previous tenant’s cache before loading next |
| Schema bump | Migrate or wipe local cache; cloud unchanged |
| “Clear history on this device” | Wipe local only; cloud unchanged unless user requests account delete |

---

## 3. Sync protocol options (multi-device)

### Option A — Server-authoritative streams (recommended for conversations)

- Client opens/continues a session via API.  
- New turns are **acked by server** with `turnId` + `seq`.  
- Other devices pull via `GET turns?after_seq=` or subscribe (SSE/WebSocket) to session stream.  
- Local cache is updated only from server acks / pulls.

**Pros:** Simple reasoning; strong audit trail; natural fit for chat/voice transcripts; easy tenant isolation; no merge hell.  
**Cons:** Needs network to commit a turn; concurrent typing on two devices can interleave (acceptable for advisor chat).

### Option B — Last-write-wins (LWW) documents

- Whole profile/cart document carries `updated_at` or version vector clock; latest write replaces.  
**Pros:** Easy for small docs; good for prefs (“preferred voice on/off”).  
**Cons:** Silent data loss on concurrent edits; **unsafe for conversation transcripts** (a stale device could clobber history).

### Option C — CRDT / OT

- Mergeable structures for concurrent edits.  
**Pros:** Best offline concurrent editing.  
**Cons:** High complexity; poor fit for append-only advice logs; overkill for v1 prototype and for typical consumer profile fields; harder multi-tenant testing.

### Decision

| Domain | Protocol |
|--------|----------|
| Conversations / advice turns | **A — Server-authoritative append streams** |
| UI prefs (theme, mic default) | **B — LWW** (local-first OK; sync when convenient) |
| Future profile / regimen / cart | **Cloud document + optimistic UI**; conflict = **LWW on document** with “your other device updated this” toast; escalate to field-merge only if product requires it |
| CRDT | **Out of scope** unless a later feature needs concurrent multi-writer lists without a clear owner |

---

## 4. Consistency guarantees: v1 vs later

### 4.1 v1 (prototype)

| Entity | Guarantee | Multi-device behavior |
|--------|-----------|------------------------|
| Auth / tenant | Strong — cloud session | Device B requires login; no shared local state |
| Active voice session | **Single-writer preferred** | Device that starts the session owns live mic/TTS; other devices see **near-real-time read** after turns commit (pull every few seconds or SSE). No dual-mic. |
| Conversation history | **Read-your-writes** after server ack; **monotonic seq** per session | Device B catches up via `after_seq`; may lag seconds |
| Product cards in past turns | Immutable snapshot once acked | Same on all devices |
| Catalog | Eventual via TTL cache | Irrelevant to user consistency |
| Profile / cart | Not in v1 product surface | Extension hooks only (disabled CTAs) |

**Explicit non-guarantee in v1:** offline commit of advice turns; cross-device live barge-in; exactly-once UI animations.

### 4.2 Later (profiles, repurchase, personalization)

| Entity | Guarantee | Notes |
|--------|-----------|-------|
| Profile | Read-your-writes; LWW on conflict | Version/etag on every PUT |
| Regimen lists | Server-authoritative list ops (add/remove ids) | Prefer op log over whole-doc replace if lists grow |
| Cart | Server-authoritative; optimistic lines | Checkout always revalidates server cart |
| Conversations | Keep v1 model | Do not switch transcripts to LWW/CRDT |
| Personalization model inputs | Cloud-only derived features | Local never holds a second copy of training features |

---

## 5. Offline / flaky-network behavior (Web App voice advisor)

Voice (Xiaozhi ASR/TTS) and the advisor agent **require network**. Do not pretend the core loop works offline.

### 5.1 Policy

| Condition | Behavior |
|-----------|----------|
| Offline at launch | Show cached session list (if any) + clear banner: “需要网络以进行语音咨询”. Disable push-to-talk. |
| Flaky during listening | Stop capture gracefully; keep partial ASR only in memory; do not invent a final turn until server ack. |
| Flaky during agent reply | Keep “正在生成” state; retry idempotent `turnId` / client request id; on failure show retry CTA; do not double-append locally. |
| Offline after history loaded | Allow **read** of cached turns/cards; disable new voice/text sends. |
| Reconnect | Pull `after_seq` for open sessions; reconcile optimistic UI; drop unacked local drafts or re-submit with same idempotency key. |

### 5.2 Idempotency

Every client-originated turn send carries a **clientRequestId**. Server dedupes so retries on flaky networks do not duplicate advice.

### 5.3 What we refuse to do in v1

- Queue voice blobs on device for later upload (privacy + storage blow-up).  
- Full offline agent with local LLM.  
- Optimistic permanent local transcript without server ack.

Text draft in the input box may persist in `sessionStorage` for the tab; it is not multi-device sync.

---

## 6. Privacy / tenant isolation implications of local cache

### 6.1 Risks unique to “local cache + cloud”

- Shared family device: previous user’s recent advice visible if cache not wiped on logout.  
- Tenant A → Tenant B switch without wipe → cross-tenant leak.  
- IndexedDB survives browser restart; stolen device exposure window.  
- Caching product cards that embed user-condition text could concentrate sensitive context on disk.

### 6.2 Required controls

1. **Cache key namespace:** `tenantId:userId:…` on every store.  
2. **Logout / tenant switch = full local wipe** for that app origin partition.  
3. **No cache of raw audio.**  
4. **Minimize PII in summaries** (title from first user utterance truncated; no full health narrative in session index).  
5. **HttpOnly secure cookies or equivalent** for auth where possible; if tokens in JS memory, avoid long-lived tokens in IndexedDB.  
6. **Clear-site-data** path for account delete / support.  
7. **Multi-tenant server checks** remain authoritative — local cache never authorizes access.  
8. Future health profile fields: explicit consent + cloud encryption-at-rest; local cache only the fields the UI must show, still under caps.

### 6.3 Browser reality check

Web App storage is origin-scoped, not as strong as OS app sandboxes. Treat local data as **convenient and lossy**, not a vault. Sensitive durability lives in cloud with tenant RLS / row filters.

---

## 7. Explicit trade-offs table + recommendation

| Approach | Local growth | Multi-device consistency | Complexity | Fits voice Web App? | Verdict |
|----------|--------------|--------------------------|------------|---------------------|---------|
| **Cloud SoT + bounded cache + server append streams** | Controlled by K/M/TTL | Strong for history; seconds of lag OK | Low–medium | Yes | **Choose** |
| Offline-first + CRDT sync | Hard to bound; merge metadata grows | Strong concurrent merge | High | Poor (voice needs net anyway) | Reject for v1–v2 |
| LWW everything including transcripts | Easy caps | Risk of history clobber | Low | Dangerous | Reject for conversations |
| Cloud-only, no local cache | Zero local growth | Strong if online | Lowest | Weak UX on revisit / flaky net | Reject — violates stated local+cloud preference and hurts UX |
| Mirror full history on device | Unbounded | Strong when synced | Medium | No — violates bound constraint | Reject |

**Approved direction if user agrees:** implement (when coding starts) **cloud-authoritative conversations**, **bounded IndexedDB working set**, **idempotent turn submit**, **logout wipe**, **single live voice writer**, **LWW only for harmless prefs / later whole-doc profile**.

---

## 8. Open questions / risks

1. **Xiaozhi session affinity:** Does the voice SDK bind a live session to one browser tab/device in a way that blocks multi-device listen-only? Need vendor docs at implementation time.  
2. **Retention / compliance:** Cloud conversation retention period and whether users can delete history (affects “cloud is archive” assumption).  
3. **Shared household accounts vs per-person login:** Changes logout-wipe expectations.  
4. **SSE vs polling for multi-device catch-up in v1:** Polling is enough for prototype; SSE if latency budget tight.  
5. **Quota API variance:** Safari / private mode may aggressively evict IndexedDB — design must tolerate empty cache.  
6. **Advice snapshot size:** Product cards with large copy could pressure the 25–40 MB budget if M is too high — validate with real payloads.  
7. **Future WeChat / mini-program shell:** Different storage APIs; keep sync contract cloud-centric so shells stay thin.  
8. **Agent tool traces:** Keep out of user-visible sync and out of local cache (debug-only, cloud ops retention separate).

---

## Decisions for user approval

Please approve or amend:

1. **Cloud = sole durable SoT;** local = bounded working cache; voice media = ephemeral.  
2. **Caps:** K=20 sessions, M=40 turns/session, ~25–40 MB budget, catalog TTL 24h; no TTS/audio disk cache in v1.  
3. **Conversations:** server-authoritative append + `clientRequestId` idempotency; not LWW/CRDT.  
4. **Multi-device:** one live voice writer; other devices read after commit.  
5. **Offline:** read-only cache; no offline voice advice commits.  
6. **Privacy:** tenant-scoped keys; wipe on logout/tenant switch; never cache raw audio.  
7. **Later profiles/carts:** cloud docs + optimistic UI + document LWW; revisit field-merge only if needed.  
8. **CRDT:** explicitly deferred / out of scope until a concrete concurrent-edit requirement appears.

---

## Out of scope for this document

- Implementation, schemas, API shapes, or library choices  
- Catalog MCP/CLI design (non-user data)  
- Brand / UI  
- Agent safety rails (covered in product design spec)
