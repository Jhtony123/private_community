import { describe, it, expect } from "vitest";
import {
  createInProcessProductTools,
  createMcpShapedProductTools,
  MCP_TOOL_NAMES,
} from "@hqyt/catalog";

describe("MCP swap proof", () => {
  const path = "packages/catalog/data/huqingyutang-products.v1.json";

  it("exposes identical tool names and search results", async () => {
    const inprocess = createInProcessProductTools(path);
    const mcp = createMcpShapedProductTools(path);
    expect([...mcp.tools]).toEqual([...MCP_TOOL_NAMES]);
    const a = await inprocess.searchProducts({
      tenantId: "huqingyutang",
      query: "睡眠",
    });
    const b = await mcp.port.searchProducts({
      tenantId: "huqingyutang",
      query: "睡眠",
    });
    expect(b.map((x) => x.id)).toEqual(a.map((x) => x.id));
  });
});
