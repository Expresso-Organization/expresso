import { useLayoutEffect, useRef, useState } from "react";
import type { AgentMessage } from "@expresso/contracts";

/** 새로 붙은 카드를 진행 중으로 보이는 최소 시간. 누르자마자 카드가 튀어나오면 일을 한 것 같지 않다. */
export const TOOL_HOLD_MS = 1_000;

/**
 * 이 화면에 새로 붙은 도구 카드 가운데, 처음 본 지 `TOOL_HOLD_MS`가 지나지 않은 것의 id.
 *
 * 그동안 카드는 진행 중 단계로만 보인다. 대화를 처음 불러올 때 이미 있던 카드는 붙잡지 않는다 —
 * 다시 연 대화가 1초씩 늦게 그려지지 않는다. 오래 돈 도구는 처음 본 때부터 세므로 끝난 뒤 더 기다리지 않는다.
 */
export function useHeldTools(conversationId: string | null, messages: AgentMessage[] | undefined): ReadonlySet<string> {
  const seen = useRef<{ conversationId: string | null; at: Map<string, number> } | null>(null);
  const [held, setHeld] = useState<ReadonlySet<string>>(() => new Set());
  // 가장 이른 카드의 기다림이 끝나면 한 번 더 셈한다.
  const [tick, setTick] = useState(0);

  // 그리기 전에 셈한다 — 새 카드가 한 프레임 보였다가 접히지 않는다.
  useLayoutEffect(() => {
    if (!messages) return;
    const now = performance.now();
    const ids = messages.flatMap(message => message.tools.map(tool => tool.id));
    // 대화를 처음 불러오면(또는 다른 대화로 바뀌면) 지금 있는 카드는 이미 있던 것이다.
    if (seen.current?.conversationId !== conversationId) {
      seen.current = { conversationId, at: new Map(ids.map(id => [id, -Infinity])) };
      setHeld(new Set());
      return;
    }
    const at = seen.current.at;
    for (const id of ids) if (!at.has(id)) at.set(id, now);
    const waiting = ids.filter(id => now - at.get(id)! < TOOL_HOLD_MS);
    setHeld(current => (current.size === waiting.length && waiting.every(id => current.has(id)) ? current : new Set(waiting)));
    if (!waiting.length) return;
    const next = Math.min(...waiting.map(id => at.get(id)! + TOOL_HOLD_MS - now));
    const timer = window.setTimeout(() => setTick(value => value + 1), Math.max(0, next) + 5);
    return () => window.clearTimeout(timer);
  }, [conversationId, messages, tick]);

  return held;
}
