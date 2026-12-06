import { CACHE_SCHEMA_VERSION, type CacheMeta } from "./bounds";

export async function wipeLocalCache(dbName = "hqyt-cache-v1"): Promise<void> {
  if (typeof indexedDB === "undefined") return;
  await new Promise<void>((resolve, reject) => {
    const req = indexedDB.deleteDatabase(dbName);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error ?? new Error("wipe failed"));
    req.onblocked = () => resolve();
  });
}

export function emptyMeta(tenantId: string): CacheMeta {
  return {
    tenantId,
    cacheSchemaVersion: CACHE_SCHEMA_VERSION,
  };
}
