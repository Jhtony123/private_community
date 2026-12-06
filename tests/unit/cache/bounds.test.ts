import { describe, it, expect } from "vitest";
import {
  applyBounds,
  CACHE_CAPS,
  CACHE_SCHEMA_VERSION,
  shouldWipeCache,
  type CacheState,
} from "../../../apps/web/lib/cache/bounds";

function makeState(overrides: Partial<CacheState> = {}): CacheState {
  return {
    meta: {
      tenantId: "huqingyutang",
      cacheSchemaVersion: CACHE_SCHEMA_VERSION,
    },
    sessions: Array.from({ length: 25 }, (_, i) => ({
      sessionId: `s${i}`,
      tenantId: "huqingyutang",
      updatedAt: new Date(Date.now() - i * 1000).toISOString(),
      turns: Array.from({ length: 50 }, (__, j) => ({
        seq: j + 1,
        payloadBytes: 1000,
      })),
    })),
    catalogEntries: 200,
    estimatedBytes: 0,
    ...overrides,
  };
}

describe("cache bounds", () => {
  it("caps sessions and turns", () => {
    const next = applyBounds(makeState());
    expect(next.sessions.length).toBeLessThanOrEqual(CACHE_CAPS.maxSessions);
    for (const s of next.sessions) {
      expect(s.turns.length).toBeLessThanOrEqual(CACHE_CAPS.maxTurnsPerSession);
    }
    expect(next.catalogEntries).toBeLessThanOrEqual(CACHE_CAPS.catalogMaxEntries);
  });

  it("wipes on tenant switch / schema / logout", () => {
    expect(
      shouldWipeCache({
        meta: {
          tenantId: "huqingyutang",
          cacheSchemaVersion: CACHE_SCHEMA_VERSION,
        },
        nextTenantId: "other",
      }),
    ).toBe(true);
    expect(
      shouldWipeCache({
        meta: { tenantId: "huqingyutang", cacheSchemaVersion: 0 },
        nextTenantId: "huqingyutang",
      }),
    ).toBe(true);
    expect(
      shouldWipeCache({
        meta: {
          tenantId: "huqingyutang",
          cacheSchemaVersion: CACHE_SCHEMA_VERSION,
        },
        nextTenantId: "huqingyutang",
        logout: true,
      }),
    ).toBe(true);
  });
});
