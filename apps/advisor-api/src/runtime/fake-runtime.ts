import type {
  AgentRuntimePort,
  InteractionEvent,
  ProductCardSnapshot,
} from "@hqyt/domain";
import { trimHistory } from "./session-memory.js";

export function createFakeRuntime(): AgentRuntimePort {
  return {
    async *runTurn({ pack, history, request, tools, signal }) {
      if (signal.aborted) return;

      trimHistory(history, pack.limits.maxTurnsRetained);

      const cards: ProductCardSnapshot[] = await tools.searchProducts({
        tenantId: request.tenantId,
        query: request.inputText,
      });

      if (signal.aborted) return;

      if (cards.length > 0) {
        const event: InteractionEvent = {
          type: "product_cards",
          schemaVersion: 1,
          cards,
        };
        yield event;
      }

      const names = cards.map((c) => c.name).join("、");
      const pitches = cards
        .slice(0, 3)
        .map((c) => {
          const summary = c.benefitSummary.replace(/[。．.]+$/u, "");
          return `「${c.name}」${summary}`;
        })
        .join("；");

      const displayText =
        cards.length > 0
          ? `听您提到「${request.inputText}」——结合目录事实，可参考：${pitches || names}。请一并查看使用注意；有慢性病或正在服药，请线下问诊。`
          : `听您说「${request.inputText}」。目录里暂未匹配到合适商品，您可以换个养生方向（睡眠、气血、脾胃、关节、润燥）再试。`;

      const ttsText =
        cards.length > 0
          ? `为您找到${cards.length}款调理参考，请查看商品说明与使用注意。`
          : `暂未匹配到合适商品，请换个方向再试。`;

      yield {
        type: "assistant_text",
        schemaVersion: 1,
        delta: displayText,
        displayText,
        ttsText,
      } satisfies InteractionEvent;

      yield {
        type: "turn_done",
        schemaVersion: 1,
        turnId: "pending",
        seq: 0,
      } satisfies InteractionEvent;
    },
  };
}
