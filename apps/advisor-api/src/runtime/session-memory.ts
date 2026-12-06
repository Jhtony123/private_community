import type { TurnRecord } from "@hqyt/domain";

/** Ring buffer of turns retained for runtime context. */
export function trimHistory(
  history: TurnRecord[],
  maxTurns: number,
): TurnRecord[] {
  if (history.length <= maxTurns) return history;
  return history.slice(history.length - maxTurns);
}
