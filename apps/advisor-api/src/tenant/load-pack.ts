import { readFileSync, existsSync } from "node:fs";
import { resolve, normalize, sep } from "node:path";
import type { TenantConfigPort, TenantId, TenantPack } from "@hqyt/domain";
import { SCHEMA_VERSION } from "@hqyt/domain";

export function createFileTenantConfigPort(rootDir: string): TenantConfigPort {
  const tenantsRoot = resolve(rootDir, "tenants");

  return {
    async getPack(tenantId: TenantId): Promise<TenantPack> {
      if (!tenantId || /[^a-z0-9_-]/i.test(tenantId)) {
        throw new Error(`Unknown tenant: ${tenantId}`);
      }
      const packPath = resolve(tenantsRoot, tenantId, "pack.v1.json");
      const normalizedRoot = normalize(tenantsRoot + sep);
      if (!normalize(packPath).startsWith(normalizedRoot)) {
        throw new Error(`Unknown tenant: ${tenantId}`);
      }
      if (!existsSync(packPath)) {
        throw new Error(`Unknown tenant: ${tenantId}`);
      }
      const pack = JSON.parse(readFileSync(packPath, "utf8")) as TenantPack;
      if (pack.schemaVersion !== SCHEMA_VERSION) {
        throw new Error(`Unsupported schemaVersion for tenant ${tenantId}`);
      }
      if (pack.tenantId !== tenantId) {
        throw new Error(`Tenant pack id mismatch for ${tenantId}`);
      }
      return pack;
    },
  };
}
