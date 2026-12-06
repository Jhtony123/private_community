import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { TenantId } from "@hqyt/domain";
import type { CatalogPort, MockProduct } from "./catalog-port.js";

const LIVE_TENANT = "huqingyutang";

export function createMockCatalogAdapter(
  catalogPath: string,
  cwd = process.cwd(),
): CatalogPort {
  const absolute = resolve(cwd, catalogPath);
  let cache: MockProduct[] | null = null;

  function load(): MockProduct[] {
    if (!cache) {
      cache = JSON.parse(readFileSync(absolute, "utf8")) as MockProduct[];
    }
    return cache;
  }

  return {
    async listProducts(tenantId: TenantId) {
      if (tenantId !== LIVE_TENANT) return [];
      return load();
    },
    async getById(tenantId: TenantId, id: string) {
      if (tenantId !== LIVE_TENANT) return null;
      return load().find((p) => p.id === id) ?? null;
    },
  };
}
