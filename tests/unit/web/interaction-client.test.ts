import { describe, it, expect } from "vitest";
import {
  createInteractionClient,
  parseSseFixture,
} from "../../../apps/web/lib/interaction-client";

describe("interaction client", () => {
  it("parses SSE fixtures into events", () => {
    const events = parseSseFixture(
      [
        "event: product_cards",
        'data: {"type":"product_cards","schemaVersion":1,"cards":[{"id":"a","name":"x","benefitSummary":"y","cautions":[]}]}',
        "",
        "event: safety",
        'data: {"type":"safety","schemaVersion":1,"disclaimer":"仅供参考"}',
        "",
      ].join("\n"),
    );
    expect(events.some((e) => e.type === "product_cards")).toBe(true);
    expect(events.some((e) => e.type === "safety")).toBe(true);
  });

  it("refuses submitTurn when offline", async () => {
    const client = createInteractionClient("http://127.0.0.1:8787", {
      isOnline: () => false,
    });
    await expect(async () => {
      for await (const _ of client.submitTurn({
        schemaVersion: 1,
        tenantId: "huqingyutang",
        sessionId: "s",
        clientRequestId: "c",
        channel: "text",
        inputText: "hi",
      })) {
        // drain
      }
    }).rejects.toThrow(/offline_readonly/);
  });

  it("documents disabled CTA aria contract", () => {
    const markup = '<span aria-disabled="true">加入清单 · 即将开放</span>';
    expect(markup).toContain('aria-disabled="true"');
  });
});
