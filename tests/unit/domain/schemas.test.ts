import { describe, it, expect } from "vitest";
import { SCHEMA_VERSION, type SubmitTurnRequest } from "@hqyt/domain";

describe("domain v1", () => {
  it("pins schemaVersion to 1", () => {
    expect(SCHEMA_VERSION).toBe(1);
  });

  it("submit turn requires final inputText + clientRequestId", () => {
    const req: SubmitTurnRequest = {
      schemaVersion: 1,
      tenantId: "huqingyutang",
      sessionId: "s1",
      clientRequestId: "crid-1",
      channel: "voice",
      inputText: "最近睡眠不好，有没有调理建议？",
    };
    expect(req.inputText.length).toBeGreaterThan(0);
    expect(req.clientRequestId).toBeTruthy();
  });
});
