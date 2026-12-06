import type { ProductCardSnapshot, ProductToolsPort, TenantId } from "@hqyt/domain";
import { createMockCatalogAdapter } from "./mock-catalog-adapter.js";
import type { MockProduct } from "./catalog-port.js";

const LIVE_TENANT: TenantId = "huqingyutang";

function toCard(p: MockProduct): ProductCardSnapshot {
  return {
    id: p.id,
    name: p.name,
    benefitSummary: p.short_pitch,
    cautions: p.contraindications,
    benefitTags: p.benefit_tags,
    suitableFor: p.suitable_for,
  };
}

function score(product: MockProduct, query: string, tags?: string[]): number {
  const q = query.toLowerCase();
  const hay = [
    product.name,
    product.category,
    product.short_pitch,
    ...product.benefit_tags,
    ...product.suitable_for,
  ]
    .join(" ")
    .toLowerCase();
  let s = 0;
  for (const token of q.split(/\s+/).filter(Boolean)) {
    if (hay.includes(token)) s += 2;
  }
  // Chinese keyword hints
  const hints: Record<string, string[]> = {
    睡眠: ["睡眠", "安神", "失眠", "浅眠"],
    气血: ["气血", "补血", "乏力", "阿胶", "人参"],
    脾胃: ["脾胃", "消化", "消食", "积食", "胀"],
    关节: ["关节", "腰膝", "筋骨"],
    润燥: ["润燥", "口干", "生津", "秋燥", "喉咙"],
    日常: ["日常", "明目", "清润", "疲劳"],
  };
  for (const [cat, keys] of Object.entries(hints)) {
    if (keys.some((k) => query.includes(k)) && product.category.includes(cat)) {
      s += 5;
    }
  }
  if (tags?.length) {
    for (const t of tags) {
      if (
        product.benefit_tags.includes(t) ||
        product.suitable_for.includes(t)
      ) {
        s += 3;
      }
    }
  }
  return s;
}

export function createInProcessProductTools(
  catalogPath: string,
  cwd = process.cwd(),
): ProductToolsPort {
  const catalog = createMockCatalogAdapter(catalogPath, cwd);

  return {
    async searchProducts({ query, tags, tenantId }) {
      if (tenantId !== LIVE_TENANT) return [];
      const products = await catalog.listProducts(tenantId);
      return products
        .map((p) => ({ p, s: score(p, query, tags) }))
        .filter((x) => x.s > 0)
        .sort((a, b) => b.s - a.s)
        .slice(0, 6)
        .map((x) => toCard(x.p));
    },

    async getProduct({ id, tenantId }) {
      if (tenantId !== LIVE_TENANT) return null;
      const p = await catalog.getById(tenantId, id);
      return p ? toCard(p) : null;
    },

    async checkContraindications({ productIds, conditions, tenantId }) {
      if (tenantId !== LIVE_TENANT) {
        return productIds.map((productId) => ({
          productId,
          blocked: false,
          reasons: [],
        }));
      }
      const products = await catalog.listProducts(tenantId);
      return productIds.map((productId) => {
        const p = products.find((x) => x.id === productId);
        if (!p) {
          return { productId, blocked: false, reasons: [] };
        }
        const reasons = p.contraindications.filter((c) =>
          conditions.some(
            (cond) => c.includes(cond) || condIncludesCaution(cond, c),
          ),
        );
        return { productId, blocked: reasons.length > 0, reasons };
      });
    },
  };
}

function condIncludesCaution(condition: string, caution: string): boolean {
  const map: Record<string, string[]> = {
    备孕: ["备孕", "孕妇", "妊娠"],
    妊娠: ["孕妇", "妊娠", "禁用"],
    怀孕: ["孕妇", "妊娠"],
    高血压: ["高血压"],
    糖尿病: ["糖尿病", "糖分"],
  };
  const aliases = map[condition] ?? [condition];
  return aliases.some((a) => caution.includes(a));
}
