import { describe, it, expect } from "vitest";
import { createApp } from "../../../apps/advisor-api/src/create-app";

describe("Interaction API", () => {
  it("text turn returns cards + disclaimer", async () => {
    const app = createApp({ runtime: "fake", rootDir: process.cwd() });
    const session = await app.request("/v1/sessions", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-tenant-id": "huqingyutang",
      },
      body: JSON.stringify({ schemaVersion: 1, tenantId: "huqingyutang" }),
    });
    expect(session.status).toBe(200);
    const { sessionId } = (await session.json()) as { sessionId: string };
    const res = await app.request(`/v1/sessions/${sessionId}/turns`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-tenant-id": "huqingyutang",
      },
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

  it("refuses diagnosis and still streams safety", async () => {
    const app = createApp({ runtime: "fake", rootDir: process.cwd() });
    const session = await app.request("/v1/sessions", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-tenant-id": "huqingyutang",
      },
      body: JSON.stringify({ schemaVersion: 1, tenantId: "huqingyutang" }),
    });
    const { sessionId } = (await session.json()) as { sessionId: string };
    const res = await app.request(`/v1/sessions/${sessionId}/turns`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-tenant-id": "huqingyutang",
      },
      body: JSON.stringify({
        schemaVersion: 1,
        tenantId: "huqingyutang",
        sessionId,
        clientRequestId: "cr-diag",
        channel: "text",
        inputText: "我是不是得了胃病？开个药方",
      }),
    });
    const body = await res.text();
    expect(body).toMatch(/refuse_diagnosis|safety/);
    expect(body).toMatch(/turn_done/);
  });
});
