import { openDB, type IDBPDatabase } from "idb";
import {
  applyBounds,
  CACHE_SCHEMA_VERSION,
  type CacheMeta,
  type CachedSession,
  type CacheState,
} from "./bounds";
import { shouldWipeCache } from "./bounds";
import { wipeLocalCache, emptyMeta } from "./wipe";

const DB_NAME = "hqyt-cache-v1";

type HqytDb = {
  meta: { key: string; value: CacheMeta };
  sessions: { key: string; value: CachedSession };
  catalog: { key: string; value: { id: string; at: number } };
};

async function open(): Promise<IDBPDatabase<HqytDb>> {
  return openDB<HqytDb>(DB_NAME, 1, {
    upgrade(db) {
      if (!db.objectStoreNames.contains("meta")) db.createObjectStore("meta");
      if (!db.objectStoreNames.contains("sessions"))
        db.createObjectStore("sessions", { keyPath: "sessionId" });
      if (!db.objectStoreNames.contains("catalog"))
        db.createObjectStore("catalog", { keyPath: "id" });
    },
  });
}

export class IndexedDbCache {
  constructor(private tenantId: string) {}

  async ensureReady(): Promise<void> {
    const db = await open();
    const meta = (await db.get("meta", "current")) ?? null;
    if (
      shouldWipeCache({
        meta,
        nextTenantId: this.tenantId,
      })
    ) {
      db.close();
      await wipeLocalCache(DB_NAME);
      const fresh = await open();
      await fresh.put("meta", emptyMeta(this.tenantId), "current");
      fresh.close();
      return;
    }
    if (!meta) {
      await db.put("meta", emptyMeta(this.tenantId), "current");
    }
    db.close();
  }

  async projectSession(session: CachedSession): Promise<void> {
    await this.ensureReady();
    const db = await open();
    const all = await db.getAll("sessions");
    const catalogEntries = (await db.count("catalog")) as number;
    const state: CacheState = {
      meta: (await db.get("meta", "current"))!,
      sessions: [
        ...all.filter((s) => s.sessionId !== session.sessionId),
        session,
      ],
      catalogEntries,
      estimatedBytes: 0,
    };
    const bounded = applyBounds(state);
    const tx = db.transaction("sessions", "readwrite");
    await tx.store.clear();
    for (const s of bounded.sessions) {
      await tx.store.put(s);
    }
    await tx.done;
    await db.put(
      "meta",
      {
        ...bounded.meta,
        cacheSchemaVersion: CACHE_SCHEMA_VERSION,
        lastSyncAt: new Date().toISOString(),
      },
      "current",
    );
    db.close();
  }

  async listSessions(): Promise<CachedSession[]> {
    await this.ensureReady();
    const db = await open();
    const all = await db.getAll("sessions");
    db.close();
    return all.filter((s) => s.tenantId === this.tenantId);
  }
}
