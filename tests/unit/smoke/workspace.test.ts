import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

describe("monorepo workspace", () => {
  it("declares all four packages", () => {
    const ws = readFileSync(resolve("pnpm-workspace.yaml"), "utf8");
    expect(ws).toContain("apps/*");
    expect(ws).toContain("packages/*");
    for (const name of ["web", "advisor-api"]) {
      const pkg = JSON.parse(
        readFileSync(resolve(`apps/${name}/package.json`), "utf8"),
      );
      expect(pkg.name).toMatch(/^@hqyt\//);
    }
    for (const name of ["domain", "catalog"]) {
      const pkg = JSON.parse(
        readFileSync(resolve(`packages/${name}/package.json`), "utf8"),
      );
      expect(pkg.name).toBe(`@hqyt/${name}`);
    }
  });
});
