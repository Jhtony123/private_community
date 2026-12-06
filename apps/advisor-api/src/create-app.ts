import { Hono } from "hono";
import { cors } from "hono/cors";
import { streamSSE } from "hono/streaming";
import type {
  AgentRuntimePort,
  InteractionEvent,
  ProductCardSnapshot,
  ProductToolsPort,
  SubmitTurnRequest,
  TenantConfigPort,
  UserDataPort,
} from "@hqyt/domain";
import { createFileTenantConfigPort } from "./tenant/load-pack.js";
import { createMemoryUserDataStore } from "./userdata/memory-store.js";
import { createInProcessProductTools, createMcpShapedProductTools } from "@hqyt/catalog";
import { createFakeRuntime } from "./runtime/fake-runtime.js";
import { createEnvModelPort } from "./runtime/model-port-adapter.js";
import { preFilter } from "./safety/pre-filter.js";
import { postFilter } from "./safety/post-filter.js";
import { resolve } from "node:path";

export type AppDeps = {
  rootDir?: string;
  runtime?: "fake" | "agentscope";
  tenantPort?: TenantConfigPort;
  userData?: UserDataPort;
  tools?: ProductToolsPort;
  agentRuntime?: AgentRuntimePort;
};

type CancelMap = Map<string, AbortController>;

export function createApp(deps: AppDeps = {}) {
  const rootDir = deps.rootDir ?? process.cwd();
  const tenantPort =
    deps.tenantPort ?? createFileTenantConfigPort(rootDir);
  const userData = deps.userData ?? createMemoryUserDataStore();
  const toolsMode = process.env.HQYT_PRODUCT_TOOLS ?? "inprocess";
  const catalogLocator =
    "packages/catalog/data/huqingyutang-products.v1.json";
  const tools =
    deps.tools ??
    (toolsMode === "mcp"
      ? createMcpShapedProductTools(catalogLocator, rootDir).port
      : createInProcessProductTools(catalogLocator, rootDir));
  const runtimeFlag =
    deps.runtime ??
    ((process.env.HQYT_RUNTIME as "fake" | "agentscope") || "fake");
  const agentRuntime = deps.agentRuntime ?? createFakeRuntime();
  const model = createEnvModelPort();
  const cancels: CancelMap = new Map();

  const app = new Hono();
  app.use("*", cors({ origin: "*" }));

  app.get("/health", (c) =>
    c.json({ ok: true, runtime: runtimeFlag, root: resolve(rootDir) }),
  );

  app.post("/v1/sessions", async (c) => {
    const tenantHeader = c.req.header("x-tenant-id");
    const body = await c.req.json<{
      schemaVersion: 1;
      tenantId: string;
      userId?: string;
    }>();
    if (!tenantHeader || tenantHeader !== body.tenantId) {
      return c.json({ error: "x-tenant-id mismatch" }, 400);
    }
    await tenantPort.getPack(body.tenantId);
    const { sessionId } = await userData.createSession({
      schemaVersion: 1,
      tenantId: body.tenantId,
      userId: body.userId,
    });
    return c.json({
      schemaVersion: 1,
      sessionId,
      tenantId: body.tenantId,
    });
  });

  app.get("/v1/sessions/:sessionId/turns", async (c) => {
    const tenantId = c.req.query("tenantId") ?? c.req.header("x-tenant-id");
    if (!tenantId) return c.json({ error: "tenantId required" }, 400);
    const afterSeq = Number(c.req.query("after_seq") ?? "0");
    const turns = await userData.listTurns({
      tenantId,
      sessionId: c.req.param("sessionId"),
      afterSeq,
    });
    return c.json({ turns });
  });

  app.post("/v1/sessions/:sessionId/cancel", async (c) => {
    const sessionId = c.req.param("sessionId");
    const ctrl = cancels.get(sessionId);
    ctrl?.abort();
    cancels.delete(sessionId);
    return c.json({ ok: true });
  });

  app.post("/v1/sessions/:sessionId/turns", async (c) => {
    const sessionId = c.req.param("sessionId");
    const tenantHeader = c.req.header("x-tenant-id");
    const request = (await c.req.json()) as SubmitTurnRequest;

    if (!tenantHeader || tenantHeader !== request.tenantId) {
      return c.json({ error: "x-tenant-id mismatch" }, 400);
    }
    if (request.sessionId !== sessionId) {
      return c.json({ error: "sessionId mismatch" }, 400);
    }

    const pack = await tenantPort.getPack(request.tenantId);

    return streamSSE(c, async (stream) => {
      const send = async (ev: InteractionEvent) => {
        await stream.writeSSE({
          event: ev.type,
          data: JSON.stringify(ev),
        });
      };

      const log = (msg: string, extra?: Record<string, unknown>) => {
        console.log(
          JSON.stringify({
            msg,
            tenantId: request.tenantId,
            sessionId,
            clientRequestId: request.clientRequestId,
            ...extra,
          }),
        );
      };

      const userTurn = await userData.appendTurn({
        schemaVersion: 1,
        tenantId: request.tenantId,
        sessionId,
        role: "user",
        channel: request.channel,
        text: request.inputText,
        clientRequestId: request.clientRequestId,
      });
      log("user_turn_appended", { turnId: userTurn.turnId, seq: userTurn.seq });

      const gate = preFilter({ text: request.inputText, pack });
      if (!gate.allow) {
        const filtered = postFilter({
          draftText: gate.reply,
          productCards: [],
          toolWasCalled: false,
          pack,
        });
        await send({
          type: "assistant_text",
          schemaVersion: 1,
          delta: filtered.text,
          displayText: filtered.text,
          ttsText: filtered.text.slice(0, 80),
        });
        await send({
          type: "safety",
          schemaVersion: 1,
          disclaimer: filtered.safety.disclaimer,
          refused: true,
          refusalReason: gate.refusalReason,
        });
        const assistant = await userData.appendTurn({
          schemaVersion: 1,
          tenantId: request.tenantId,
          sessionId,
          role: "assistant",
          channel: request.channel,
          text: filtered.text,
          safety: {
            disclaimer: filtered.safety.disclaimer,
            refused: true,
            refusalReason: gate.refusalReason,
          },
          clientRequestId: `${request.clientRequestId}:assistant`,
        });
        await send({
          type: "turn_done",
          schemaVersion: 1,
          turnId: assistant.turnId,
          seq: assistant.seq,
        });
        return;
      }

      const ctrl = new AbortController();
      cancels.set(sessionId, ctrl);

      let draftText = "";
      let ttsText: string | undefined;
      let cards: ProductCardSnapshot[] = [];
      let toolWasCalled = false;

      try {
        const history = await userData.listTurns({
          tenantId: request.tenantId,
          sessionId,
          afterSeq: 0,
        });

        for await (const ev of agentRuntime.runTurn({
          pack,
          history,
          request,
          tools,
          model,
          signal: ctrl.signal,
        })) {
          if (ctrl.signal.aborted) break;
          if (ev.type === "product_cards") {
            toolWasCalled = true;
            cards = ev.cards;
            // defer sending until postFilter
          } else if (ev.type === "assistant_text") {
            draftText += ev.delta;
            ttsText = ev.ttsText ?? ttsText;
          } else if (ev.type === "turn_done") {
            // finalize below
          } else if (ev.type === "tool_trace") {
            // ignore in demo
          }
        }

        const filtered = postFilter({
          draftText: draftText || "暂无建议。",
          productCards: cards,
          toolWasCalled,
          pack,
        });

        if (filtered.productCards.length > 0) {
          await send({
            type: "product_cards",
            schemaVersion: 1,
            cards: filtered.productCards,
          });
        }
        await send({
          type: "assistant_text",
          schemaVersion: 1,
          delta: filtered.text,
          displayText: filtered.text,
          ttsText: ttsText ?? filtered.text.slice(0, 80),
        });
        await send({
          type: "safety",
          schemaVersion: 1,
          disclaimer: filtered.safety.disclaimer,
          refused: filtered.safety.refused,
          refusalReason: filtered.safety.refusalReason,
        });

        const assistant = await userData.appendTurn({
          schemaVersion: 1,
          tenantId: request.tenantId,
          sessionId,
          role: "assistant",
          channel: request.channel,
          text: filtered.text,
          ttsText: ttsText,
          productCards: filtered.productCards,
          safety: filtered.safety,
          clientRequestId: `${request.clientRequestId}:assistant`,
        });

        await send({
          type: "turn_done",
          schemaVersion: 1,
          turnId: assistant.turnId,
          seq: assistant.seq,
        });
        log("assistant_turn_done", {
          turnId: assistant.turnId,
          seq: assistant.seq,
        });
      } finally {
        cancels.delete(sessionId);
      }
    });
  });

  return app;
}

export type AdvisorApp = ReturnType<typeof createApp>;
