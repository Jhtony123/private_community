import type { SCHEMA_VERSION } from "./version.js";

export type TenantId = string; // v1 live: "huqingyutang"

export interface TenantPack {
  schemaVersion: typeof SCHEMA_VERSION;
  tenantId: TenantId;
  displayName: string;
  brand: {
    systemPrompt: string;
    personaNotes: string;
    disclaimer: string;
  };
  catalog: { kind: "mock_json" | "http_api"; locator: string };
  tools: {
    allowlist: Array<
      "search_products" | "get_product" | "check_contraindications"
    >;
  };
  model: { provider: string; modelName: string; secretRef: string };
  safety: {
    refuseDiagnosis: true;
    requireToolGrounding: true;
    alwaysAppendDisclaimer: true;
  };
  limits: {
    maxTurnsRetained: number;
    maxToolCallsPerTurn: number;
    rateClass: string;
  };
}
