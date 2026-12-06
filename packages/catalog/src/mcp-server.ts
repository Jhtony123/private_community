/**
 * Optional MCP-shaped swap proof for HQYT_PRODUCT_TOOLS=mcp.
 * Registers the same three tool schemas as in-process ProductToolsPort.
 * Not required for the demo hot path (L4).
 */
import { createInProcessProductTools } from "./in-process-tools.js";

const DEFAULT_CATALOG = "packages/catalog/data/huqingyutang-products.v1.json";

export const MCP_TOOL_NAMES = [
  "search_products",
  "get_product",
  "check_contraindications",
] as const;

export function createMcpShapedProductTools(
  catalogPath = DEFAULT_CATALOG,
  cwd = process.cwd(),
) {
  const inner = createInProcessProductTools(catalogPath, cwd);
  // Identical schemas/behavior — proves swap without requiring MCP SDK in CI.
  return {
    kind: "mcp-shaped" as const,
    tools: MCP_TOOL_NAMES,
    port: inner,
  };
}
