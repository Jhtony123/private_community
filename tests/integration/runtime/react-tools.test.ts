import { describe, it, expect } from "vitest";
import { createFakeRuntime } from "../../../apps/advisor-api/src/runtime/fake-runtime";
import { createInProcessProductTools } from "@hqyt/catalog";
import { createFileTenantConfigPort } from "../../../apps/advisor-api/src/tenant/load-pack";

describe("advisor runtime", () => {
  it("streams grounded cards for a sleep question", async () => {
    const pack = await createFileTenantConfigPort(process.cwd()).getPack(
      "huqingyutang",
    );
    const tools = createInProcessProductTools(pack.catalog.locator);
    const runtime = createFakeRuntime();
    const events = [];
    for await (const ev of runtime.runTurn({
      pack,
      history: [],
      tools,
      model: {
        async complete() {
          return { text: "" };
        },
      },
      signal: new AbortController().signal,
      request: {
        schemaVersion: 1,
        tenantId: "huqingyutang",
        sessionId: "s",
        clientRequestId: "c1",
        channel: "text",
        inputText: "最近总失眠，有什么调理参考？",
      },
    })) {
      events.push(ev);
    }
    expect(events.some((e) => e.type === "product_cards")).toBe(true);
    expect(events.at(-1)?.type).toBe("turn_done");
  });
});
