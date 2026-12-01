import { useEffect, useMemo, useState } from "react";
import type { AgentMessage } from "@expresso/contracts";

/** 받은 글을 이 시간 안에 다 내보내는 속도로 흘린다. 서버가 대화를 0.5초마다 보내므로 다음 묶음이 올 무렵 따라잡는다. */
const CATCH_UP_MS = 600;
/** 실행이 끝난 뒤 남은 글은 짧게 마저 흘린다. */
const FINISH_MS = 250;
/** 남은 글이 적어도 이 속도(글자/초) 밑으로는 느려지지 않는다. */
const MIN_RATE = 40;

/**
 * 실행 중인 마지막 답변의 글을 고르게 흘려 보인다.
 *
 * 서버는 답을 모았다가 대화 전체를 0.5초마다 보낸다(`/events`). 받은 글을 그대로 그리면 0.5초마다 덩어리로 쏟아진다.
 * 이 훅은 마지막 답변에서 보일 글의 길이만 줄여 돌려주고, 매 프레임 남은 글에 비례한 속도로 늘린다.
 * 다 끝난 대화를 열면 글은 처음부터 다 보인다 — 이 화면에서 실행 중인 것을 본 답변만 흘린다.
 */
export function useFlowingText(messages: AgentMessage[], running: boolean): AgentMessage[] {
  const last = messages.at(-1);
  const target = last?.role === "assistant" ? last : null;
  const full = target?.text.length ?? 0;
  // 흘리는 답변의 id, 이 화면에서 실행 중인 것을 봤는가, 지금 보이는 글자 수. 이전 렌더의 값과 견줘 렌더 중에 고친다(React의 「이전 값 저장」 방식).
  const [flow, setFlow] = useState<{ id: string | null; streaming: boolean; shown: number }>({ id: null, streaming: false, shown: Number.POSITIVE_INFINITY });
  const id = target?.id ?? null;
  if (id !== flow.id) {
    // 새 답변을 만나면 실행 중일 때만 처음부터 흘린다.
    setFlow({ id, streaming: running, shown: running ? 0 : Number.POSITIVE_INFINITY });
  } else if (running && !flow.streaming) {
    // 이미 보이던 답변에 이어 쓰는 실행(카드 단추 · 서버 알림)은 지금 보이는 데서부터 흘린다.
    setFlow({ ...flow, streaming: true, shown: Math.min(flow.shown, full) });
  }
  const { streaming, shown } = flow;

  const behind = streaming && shown < full;
  useEffect(() => {
    if (!behind) return;
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduced) { setFlow(current => ({ ...current, shown: full })); return; }
    // 속도는 묶음이 올 때(또는 실행이 끝날 때) 한 번 정한다. 매 프레임 남은 양으로 다시 정하면 끝에 가까울수록 느려져 마저 나오지 않는다.
    const rate = Math.max(MIN_RATE, ((full - shown) * 1000) / (running ? CATCH_UP_MS : FINISH_MS));
    let frame = 0;
    let before = performance.now();
    const tick = (now: number) => {
      const elapsed = Math.min(now - before, 100);
      before = now;
      setFlow(current => {
        if (current.shown >= full) return current;
        return { ...current, shown: Math.min(full, current.shown + Math.max(1, (rate * elapsed) / 1000)) };
      });
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 보이는 길이(shown)는 프레임마다 바뀐다. 속도는 묶음이 올 때의 값으로만 정한다.
  }, [behind, full, running]);

  return useMemo(() => {
    if (!target || !streaming || shown >= full) return messages;
    let cut = Math.floor(shown);
    // 서로게이트 쌍(이모지)을 반으로 자르지 않는다.
    const code = target.text.charCodeAt(cut - 1);
    if (code >= 0xd800 && code <= 0xdbff) cut += 1;
    return [...messages.slice(0, -1), { ...target, text: target.text.slice(0, cut) }];
  }, [messages, target, streaming, shown, full]);
}
