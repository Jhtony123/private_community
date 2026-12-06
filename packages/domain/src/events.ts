import type { ProductCardSnapshot } from "./product.js";

export type InteractionEvent =
  | {
      type: "assistant_text";
      schemaVersion: 1;
      delta: string;
      displayText?: string;
      ttsText?: string;
    }
  | {
      type: "product_cards";
      schemaVersion: 1;
      cards: ProductCardSnapshot[];
    }
  | {
      type: "safety";
      schemaVersion: 1;
      disclaimer: string;
      refused?: boolean;
      refusalReason?: string;
    }
  | {
      type: "turn_done";
      schemaVersion: 1;
      turnId: string;
      seq: number;
    }
  | {
      type: "tool_trace";
      schemaVersion: 1;
      debugOnly: true;
      traces: unknown[];
    };
