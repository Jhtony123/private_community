import { existsSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { serve } from "@hono/node-server";
import { createApp } from "./create-app.js";

function findMonorepoRoot(start: string): string {
  let dir = start;
  for (let i = 0; i < 8; i++) {
    if (existsSync(resolve(dir, "pnpm-workspace.yaml"))) return dir;
    const parent = dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  return process.cwd();
}

const here = dirname(fileURLToPath(import.meta.url));
const rootDir = process.env.HQYT_ROOT ?? findMonorepoRoot(here);
const port = Number(process.env.HQYT_API_PORT ?? 8787);
const app = createApp({ rootDir });

serve({ fetch: app.fetch, port, hostname: "127.0.0.1" }, (info) => {
  console.log(
    JSON.stringify({
      msg: "advisor-api_listening",
      port: info.port,
      root: rootDir,
      runtime: process.env.HQYT_RUNTIME ?? "fake",
    }),
  );
});
