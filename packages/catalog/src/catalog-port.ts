import type { TenantId } from "@hqyt/domain";

export interface MockProduct {
  id: string;
  name: string;
  category: string;
  benefit_tags: string[];
  suitable_for: string[];
  contraindications: string[];
  usage: string;
  compatibility_notes: string;
  short_pitch: string;
}

export interface CatalogPort {
  listProducts(tenantId: TenantId): Promise<MockProduct[]>;
  getById(tenantId: TenantId, id: string): Promise<MockProduct | null>;
}
