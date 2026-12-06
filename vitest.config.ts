import { defineConfig } from "vitest/config";
import { resolve } from "node:path";

export default defineConfig({
  test: {
    include: ["tests/**/*.test.ts"],
    environment: "node",
  },
  resolve: {
    alias: {
      "@hqyt/domain": resolve(__dirname, "packages/domain/src/index.ts"),
      "@hqyt/catalog": resolve(__dirname, "packages/catalog/src/index.ts"),
    },
  },
});
