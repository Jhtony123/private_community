#!/usr/bin/env node
import { createInProcessProductTools } from "./in-process-tools.js";

const DEFAULT_CATALOG = "packages/catalog/data/huqingyutang-products.v1.json";

async function main() {
  const [cmd, ...rest] = process.argv.slice(2);
  const tools = createInProcessProductTools(DEFAULT_CATALOG);
  const tenantId = "huqingyutang";

  if (cmd === "search_products") {
    const qi = rest.indexOf("--query");
    const query = qi >= 0 ? rest[qi + 1] ?? "" : rest.join(" ");
    const hits = await tools.searchProducts({ tenantId, query });
    process.stdout.write(JSON.stringify(hits, null, 2) + "\n");
    return;
  }

  if (cmd === "get_product") {
    const ii = rest.indexOf("--id");
    const id = ii >= 0 ? rest[ii + 1] ?? "" : rest[0] ?? "";
    const hit = await tools.getProduct({ tenantId, id });
    process.stdout.write(JSON.stringify(hit, null, 2) + "\n");
    return;
  }

  if (cmd === "check_contraindications") {
    const idsIdx = rest.indexOf("--ids");
    const condIdx = rest.indexOf("--conditions");
    const productIds = (idsIdx >= 0 ? rest[idsIdx + 1] ?? "" : "")
      .split(",")
      .filter(Boolean);
    const conditions = (condIdx >= 0 ? rest[condIdx + 1] ?? "" : "")
      .split(",")
      .filter(Boolean);
    const result = await tools.checkContraindications({
      tenantId,
      productIds,
      conditions,
    });
    process.stdout.write(JSON.stringify(result, null, 2) + "\n");
    return;
  }

  process.stderr.write(
    "Usage: cli.ts search_products --query <q> | get_product --id <id> | check_contraindications --ids a,b --conditions x,y\n",
  );
  process.exit(1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
