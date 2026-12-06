import type {
  InteractionEvent,
  SubmitTurnRequest,
  TurnRecord,
} from "@hqyt/domain";
import {
  assertCanMutateAdvice,
  type OfflineGate,
  createOfflineGate,
} from "./cache/online";

export type InteractionClient = {
  createSession(tenantId: string): Promise<{ sessionId: string }>;
  submitTurn(req: SubmitTurnRequest): AsyncGenerator<InteractionEvent>;
  pullTurns(
    sessionId: string,
    tenantId: string,
    afterSeq: number,
  ): Promise<TurnRecord[]>;
  cancel(sessionId: string, tenantId: string): Promise<void>;
};

function parseSseChunk(chunk: string): InteractionEvent[] {
  const events: InteractionEvent[] = [];
  const blocks = chunk.split("\n\n");
  for (const block of blocks) {
    const dataLine = block
      .split("\n")
      .find((l) => l.startsWith("data:"));
    if (!dataLine) continue;
    const json = dataLine.replace(/^data:\s?/, "").trim();
    if (!json) continue;
    try {
      events.push(JSON.parse(json) as InteractionEvent);
    } catch {
      // ignore-unknown
    }
  }
  return events;
}

export function createInteractionClient(
  baseUrl: string,
  gate: OfflineGate = createOfflineGate(),
): InteractionClient {
  return {
    async createSession(tenantId: string) {
      const res = await fetch(`${baseUrl}/v1/sessions`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-tenant-id": tenantId,
        },
        body: JSON.stringify({ schemaVersion: 1, tenantId }),
      });
      if (!res.ok) throw new Error(`createSession failed: ${res.status}`);
      const body = (await res.json()) as { sessionId: string };
      return { sessionId: body.sessionId };
    },

    async *submitTurn(req: SubmitTurnRequest) {
      const mutate = assertCanMutateAdvice({ online: gate.isOnline() });
      if (!mutate.allowed) {
        throw new Error(mutate.reason);
      }
      const res = await fetch(
        `${baseUrl}/v1/sessions/${req.sessionId}/turns`,
        {
          method: "POST",
          headers: {
            "content-type": "application/json",
            "x-tenant-id": req.tenantId,
            accept: "text/event-stream",
          },
          body: JSON.stringify(req),
        },
      );
      if (!res.ok || !res.body) {
        throw new Error(`submitTurn failed: ${res.status}`);
      }
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const parts = buffer.split("\n\n");
        buffer = parts.pop() ?? "";
        for (const part of parts) {
          for (const ev of parseSseChunk(part + "\n\n")) {
            yield ev;
          }
        }
      }
      if (buffer.trim()) {
        for (const ev of parseSseChunk(buffer)) yield ev;
      }
    },

    async pullTurns(sessionId, tenantId, afterSeq) {
      const url = new URL(
        `${baseUrl}/v1/sessions/${sessionId}/turns`,
      );
      url.searchParams.set("tenantId", tenantId);
      url.searchParams.set("after_seq", String(afterSeq));
      const res = await fetch(url, {
        headers: { "x-tenant-id": tenantId },
      });
      if (!res.ok) throw new Error(`pullTurns failed: ${res.status}`);
      const body = (await res.json()) as { turns: TurnRecord[] };
      return body.turns;
    },

    async cancel(sessionId, tenantId) {
      await fetch(`${baseUrl}/v1/sessions/${sessionId}/cancel`, {
        method: "POST",
        headers: { "x-tenant-id": tenantId },
      });
    },
  };
}

/** Pure SSE parser for unit tests */
export function parseSseFixture(text: string): InteractionEvent[] {
  return parseSseChunk(text);
}
