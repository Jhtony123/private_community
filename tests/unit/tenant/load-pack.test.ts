import { describe, it, expect } from "vitest";
import { createFileTenantConfigPort } from "../../../apps/advisor-api/src/tenant/load-pack";

describe("TenantPack", () => {
  const port = createFileTenantConfigPort(process.cwd());

  it("loads huqingyutang pack", async () => {
    const pack = await port.getPack("huqingyutang");
    expect(pack.tenantId).toBe("huqingyutang");
    expect(pack.safety.requireToolGrounding).toBe(true);
    expect(pack.tools.allowlist).toEqual([
      "search_products",
      "get_product",
      "check_contraindications",
    ]);
    expect(pack.brand.disclaimer).toMatch(/不[能会]?替代|非诊断|仅供参考/);
  });

  it("rejects unknown tenant", async () => {
    await expect(port.getPack("other-brand")).rejects.toThrow(/unknown tenant/i);
  });
});
