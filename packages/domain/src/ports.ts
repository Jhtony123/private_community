import type { TenantId, TenantPack } from "./tenant.js";
import type { ProductCardSnapshot } from "./product.js";
import type {
  CreateSessionRequest,
  SubmitTurnRequest,
  TurnRecord,
} from "./conversation.js";
import type { InteractionEvent } from "./events.js";

export interface TenantConfigPort {
  getPack(tenantId: TenantId): Promise<TenantPack>;
}

export interface ProductToolsPort {
  searchProducts(input: {
    query: string;
    tags?: string[];
    tenantId: TenantId;
  }): Promise<ProductCardSnapshot[]>;
  getProduct(input: {
    id: string;
    tenantId: TenantId;
  }): Promise<ProductCardSnapshot | null>;
  checkContraindications(input: {
    productIds: string[];
    conditions: string[];
    tenantId: TenantId;
  }): Promise<{ productId: string; blocked: boolean; reasons: string[] }[]>;
}

export interface UserDataPort {
  createSession(
    input: CreateSessionRequest,
  ): Promise<{ sessionId: string }>;
  appendTurn(
    turn: Omit<TurnRecord, "turnId" | "seq" | "createdAt">,
  ): Promise<TurnRecord>;
  listTurns(input: {
    tenantId: TenantId;
    sessionId: string;
    afterSeq: number;
  }): Promise<TurnRecord[]>;
}

/** Thin LLM seam — adapters call vendor SDKs; domain/runtime never import model SDKs directly. */
export interface ModelPort {
  complete(input: {
    tenantId: TenantId;
    secretRef: string;
    modelName: string;
    messages: Array<{
      role: "system" | "user" | "assistant";
      content: string;
    }>;
    signal: AbortSignal;
  }): Promise<{ text: string }>;
}

export interface AgentRuntimePort {
  runTurn(input: {
    pack: TenantPack;
    history: TurnRecord[];
    request: SubmitTurnRequest;
    tools: ProductToolsPort;
    model: ModelPort;
    signal: AbortSignal;
  }): AsyncIterable<InteractionEvent>;
}

export interface VoicePort {
  startListening(opts: {
    onPartial?: (text: string) => void;
    onFinal: (text: string) => void;
  }): Promise<void>;
  stopListening(): Promise<void>;
  speak(text: string): Promise<void>;
  cancelSpeech(): Promise<void>;
  abortTurn(): Promise<void>;
}

export interface CommercePort {
  // stub only — CTAs remain disabled in v1
  isEnabled(): false;
}
