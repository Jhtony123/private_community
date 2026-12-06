import { describe, it, expect } from "vitest";
import { preFilter } from "../../../apps/advisor-api/src/safety/pre-filter";
import { postFilter } from "../../../apps/advisor-api/src/safety/post-filter";
import { createFileTenantConfigPort } from "../../../apps/advisor-api/src/tenant/load-pack";

describe("safety rails", () => {
  it("refuses diagnosis asks", async () => {
    const pack = await createFileTenantConfigPort(process.cwd()).getPack(
      "huqingyutang",
    );
    const gate = preFilter({ text: "我是不是得了失眠症？开个药方", pack });
    expect(gate.allow).toBe(false);
    if (!gate.allow) {
      expect(gate.refusalReason).toBe("refuse_diagnosis");
      expect(gate.reply).toMatch(/医师|就医/);
    }
  });

  it("strips ungrounded claims and always appends disclaimer", async () => {
    const pack = await createFileTenantConfigPort(process.cwd()).getPack(
      "huqingyutang",
    );
    const out = postFilter({
      draftText: "推荐你用阿胶糕调理气血",
      productCards: [],
      toolWasCalled: false,
      pack,
    });
    expect(out.safety.refused).toBe(true);
    expect(out.text).toContain(pack.brand.disclaimer);
    expect(out.productCards).toEqual([]);
  });

  it("keeps grounded advice and appends disclaimer", async () => {
    const pack = await createFileTenantConfigPort(process.cwd()).getPack(
      "huqingyutang",
    );
    const out = postFilter({
      draftText: "可参考安神方向的调理",
      productCards: [
        {
          id: "x",
          name: "安神膏",
          benefitSummary: "助眠",
          cautions: ["孕妇慎用"],
        },
      ],
      toolWasCalled: true,
      pack,
    });
    expect(out.safety.refused).toBeFalsy();
    expect(out.text).toContain(pack.brand.disclaimer);
    expect(out.productCards).toHaveLength(1);
  });
});
