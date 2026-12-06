import { describe, it, expect } from "vitest";
import { createInProcessProductTools } from "@hqyt/catalog";

describe("product tools", () => {
  const tools = createInProcessProductTools(
    "packages/catalog/data/huqingyutang-products.v1.json",
  );

  it("search_products finds sleep-related SKUs", async () => {
    const hits = await tools.searchProducts({
      tenantId: "huqingyutang",
      query: "失眠 睡眠",
    });
    expect(hits.length).toBeGreaterThan(0);
    expect(hits[0]).toHaveProperty("id");
    expect(hits[0]).toHaveProperty("cautions");
  });

  it("get_product returns null for unknown id", async () => {
    expect(
      await tools.getProduct({ tenantId: "huqingyutang", id: "nope" }),
    ).toBeNull();
  });

  it("check_contraindications flags pregnancy when listed", async () => {
    const hits = await tools.searchProducts({
      tenantId: "huqingyutang",
      query: "气血",
    });
    const result = await tools.checkContraindications({
      tenantId: "huqingyutang",
      productIds: [hits[0].id],
      conditions: ["备孕", "妊娠"],
    });
    expect(result[0]).toHaveProperty("blocked");
  });

  it("rejects or returns empty for wrong tenantId", async () => {
    const hits = await tools.searchProducts({
      tenantId: "other-brand",
      query: "失眠",
    });
    expect(hits).toEqual([]);
  });
});
