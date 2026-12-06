import { randomUUID } from "node:crypto";
import type {
  CreateSessionRequest,
  TurnRecord,
  UserDataPort,
} from "@hqyt/domain";

type SessionKey = string;

function key(tenantId: string, sessionId: string): SessionKey {
  return `${tenantId}::${sessionId}`;
}

export function createMemoryUserDataStore(): UserDataPort {
  const sessions = new Map<
    SessionKey,
    { tenantId: string; sessionId: string; turns: TurnRecord[] }
  >();
  const byClientRequest = new Map<string, TurnRecord>();

  return {
    async createSession(input: CreateSessionRequest) {
      const sessionId = randomUUID();
      sessions.set(key(input.tenantId, sessionId), {
        tenantId: input.tenantId,
        sessionId,
        turns: [],
      });
      return { sessionId };
    },

    async appendTurn(turn) {
      const k = key(turn.tenantId, turn.sessionId);
      const session = sessions.get(k);
      if (!session) {
        throw new Error(`Unknown session for tenant ${turn.tenantId}`);
      }
      if (session.tenantId !== turn.tenantId) {
        throw new Error(`Tenant mismatch for session ${turn.sessionId}`);
      }

      const idemKey = `${k}::${turn.clientRequestId}`;
      const existing = byClientRequest.get(idemKey);
      if (existing) return existing;

      const seq = session.turns.length + 1;
      const record: TurnRecord = {
        ...turn,
        turnId: randomUUID(),
        seq,
        createdAt: new Date().toISOString(),
      };
      session.turns.push(record);
      byClientRequest.set(idemKey, record);
      return record;
    },

    async listTurns({ tenantId, sessionId, afterSeq }) {
      const session = sessions.get(key(tenantId, sessionId));
      if (!session) {
        throw new Error(`Unknown session for tenant ${tenantId}`);
      }
      if (session.tenantId !== tenantId) {
        throw new Error(`Tenant mismatch for session ${sessionId}`);
      }
      return session.turns.filter((t) => t.seq > afterSeq);
    },
  };
}
