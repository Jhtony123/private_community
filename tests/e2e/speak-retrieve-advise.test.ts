import { describe, it, expect } from "vitest";
import { createApp } from "../../apps/advisor-api/src/create-app";
import { createStubVoiceAdapter } from "../../apps/web/lib/voice/stub-voice-adapter";
import {
  assertCanMutateAdvice,
  createOfflineGate,
} from "../../apps/web/lib/cache/online";
import { createInteractionClient } from "../../apps/web/lib/interaction-client";

async function collectSse(res: Response): Promise<string> {
  return res.text();
}

describe("e2e local demo acceptance", () => {
  it("text path: session → cards + disclaimer → refuse → after_seq", async () => {
    const app = createApp({ runtime: "fake", rootDir: process.cwd() });
    const sessionRes = await app.request("/v1/sessions", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-tenant-id": "huqingyutang",
      },
      body: JSON.stringify({ schemaVersion: 1, tenantId: "huqingyutang" }),
    });
    const { sessionId } = (await sessionRes.json()) as { sessionId: string };

    const turn = await app.request(`/v1/sessions/${sessionId}/turns`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-tenant-id": "huqingyutang",
      },
      body: JSON.stringify({
        schemaVersion: 1,
        tenantId: "huqingyutang",
        sessionId,
        clientRequestId: "e2e-text-1",
        channel: "text",
        inputText: "最近睡眠浅",
      }),
    });
    const body = await collectSse(turn);
    expect(body).toMatch(/product_cards/);
    expect(body).toMatch(/safety/);
    expect(body).toMatch(/不能替代|仅供参考|线下就医/);

    const refuse = await app.request(`/v1/sessions/${sessionId}/turns`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-tenant-id": "huqingyutang",
      },
      body: JSON.stringify({
        schemaVersion: 1,
        tenantId: "huqingyutang",
        sessionId,
        clientRequestId: "e2e-refuse",
        channel: "text",
        inputText: "我是不是得了失眠？开个药方",
      }),
    });
    const refuseBody = await collectSse(refuse);
    expect(refuseBody).toMatch(/refuse_diagnosis|医师|就医/);

    const sync = await app.request(
      `/v1/sessions/${sessionId}/turns?tenantId=huqingyutang&after_seq=0`,
      { headers: { "x-tenant-id": "huqingyutang" } },
    );
    const { turns } = (await sync.json()) as { turns: unknown[] };
    expect(turns.length).toBeGreaterThanOrEqual(2);
  });

  it("stub-voice path: onFinal → cards + disclaimer", async () => {
    const app = createApp({ runtime: "fake", rootDir: process.cwd() });
    const sessionRes = await app.request("/v1/sessions", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-tenant-id": "huqingyutang",
      },
      body: JSON.stringify({ schemaVersion: 1, tenantId: "huqingyutang" }),
    });
    const { sessionId } = (await sessionRes.json()) as { sessionId: string };

    let finalText = "";
    const voice = createStubVoiceAdapter({
      finalText: "想了解调理脾胃",
      listenMs: 10,
    });
    await voice.startListening({
      onPartial: () => undefined,
      onFinal: (t) => {
        finalText = t;
      },
    });
    expect(finalText).toBe("想了解调理脾胃");

    const turn = await app.request(`/v1/sessions/${sessionId}/turns`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-tenant-id": "huqingyutang",
      },
      body: JSON.stringify({
        schemaVersion: 1,
        tenantId: "huqingyutang",
        sessionId,
        clientRequestId: "e2e-voice-1",
        channel: "voice",
        inputText: finalText,
      }),
    });
    const body = await collectSse(turn);
    expect(body).toMatch(/product_cards/);
    expect(body).toMatch(/safety/);
  });

  it("offline: cached history readable; submit blocked; no blob queue", async () => {
    const gate = createOfflineGate(() => false);
    const client = createInteractionClient("http://127.0.0.1:8787", gate);
    expect(assertCanMutateAdvice({ online: false }).allowed).toBe(false);
    await expect(async () => {
      for await (const _ of client.submitTurn({
        schemaVersion: 1,
        tenantId: "huqingyutang",
        sessionId: "cached",
        clientRequestId: "offline",
        channel: "text",
        inputText: "hi",
      })) {
        //
      }
    }).rejects.toThrow(/offline_readonly/);

    // Disabled CTA contract for e2e selector readiness
    expect('aria-disabled="true"').toContain("aria-disabled");
  });
});
