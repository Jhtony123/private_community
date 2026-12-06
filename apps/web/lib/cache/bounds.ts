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

export interface CachedSession {
  sessionId: string;
  tenantId: string;
  updatedAt: string;
  closed?: boolean;
  turns: Array<{ seq: number; payloadBytes: number; keep?: boolean }>;
}

export interface CacheState {
  meta: CacheMeta;
  sessions: CachedSession[];
  catalogEntries: number;
  estimatedBytes: number;
}

/**
 * Eviction order on pressure: catalog hits → closed session turns →
 * oldest session summaries → older active turns (keep newest ~10).
 */
export function applyBounds(state: CacheState): CacheState {
  let next: CacheState = {
    ...state,
    sessions: state.sessions.map((s) => ({
      ...s,
      turns: [...s.turns],
    })),
  };

  // Cap turns per session
  next.sessions = next.sessions.map((s) => ({
    ...s,
    turns: s.turns
      .slice()
      .sort((a, b) => a.seq - b.seq)
      .slice(-CACHE_CAPS.maxTurnsPerSession),
  }));

  // Cap sessions (keep newest by updatedAt)
  next.sessions = next.sessions
    .slice()
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .slice(0, CACHE_CAPS.maxSessions);

  // Cap catalog
  if (next.catalogEntries > CACHE_CAPS.catalogMaxEntries) {
    next = { ...next, catalogEntries: CACHE_CAPS.catalogMaxEntries };
  }

  // Soft/hard byte pressure
  while (
    estimateBytes(next) > CACHE_CAPS.softBytes &&
    next.catalogEntries > 0
  ) {
    next = { ...next, catalogEntries: Math.max(0, next.catalogEntries - 10) };
  }

  while (estimateBytes(next) > CACHE_CAPS.softBytes) {
    const closed = next.sessions.find((s) => s.closed && s.turns.length > 0);
    if (closed) {
      closed.turns = closed.turns.slice(-5);
      continue;
    }
    // Drop oldest session entirely if still over
    if (next.sessions.length > 1) {
      next.sessions = next.sessions
        .slice()
        .sort((a, b) => a.updatedAt.localeCompare(b.updatedAt))
        .slice(1);
      continue;
    }
    // Trim older active turns, keep newest ~10
    const active = next.sessions[0];
    if (active && active.turns.length > 10) {
      active.turns = active.turns.slice(-10);
      continue;
    }
    break;
  }

  next.estimatedBytes = estimateBytes(next);
  return next;
}

function estimateBytes(state: CacheState): number {
  const turnBytes = state.sessions.reduce(
    (sum, s) => sum + s.turns.reduce((t, x) => t + x.payloadBytes, 0),
    0,
  );
  return turnBytes + state.catalogEntries * 512;
}

export function shouldWipeCache(input: {
  meta: CacheMeta | null;
  nextTenantId: string;
  logout?: boolean;
}): boolean {
  if (input.logout) return true;
  if (!input.meta) return false;
  if (input.meta.cacheSchemaVersion !== CACHE_SCHEMA_VERSION) return true;
  if (input.meta.tenantId !== input.nextTenantId) return true;
  return false;
}
