import type { SCHEMA_VERSION } from "./version.js";
import type { TenantId } from "./tenant.js";
import type { ProductCardSnapshot } from "./product.js";

export interface TurnRecord {
  schemaVersion: typeof SCHEMA_VERSION;
  tenantId: TenantId;
  sessionId: string;
  turnId: string;
  seq: number;
  role: "user" | "assistant" | "system";
  channel: "voice" | "text";
  text: string;
  ttsText?: string;
  productCards?: ProductCardSnapshot[];
  safety?: { disclaimer: string; refused?: boolean; refusalReason?: string };
  clientRequestId: string;
  createdAt: string; // ISO
}

export interface CreateSessionRequest {
  schemaVersion: 1;
  tenantId: TenantId;
  userId?: string;
}

export interface SubmitTurnRequest {
  schemaVersion: 1;
  tenantId: TenantId;
  sessionId: string;
  clientRequestId: string;
  channel: "voice" | "text";
  inputText: string; // final transcript or typed text — never partial ASR
  clientContext?: { statedConditions?: string[] };
}
