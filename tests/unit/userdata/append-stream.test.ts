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
    const s1 = await store.createSession({
      schemaVersion: 1,
      tenantId: "huqingyutang",
    });
    await expect(
      store.listTurns({
        tenantId: "other",
        sessionId: s1.sessionId,
        afterSeq: 0,
      }),
    ).rejects.toThrow(/tenant/i);
  });
});
