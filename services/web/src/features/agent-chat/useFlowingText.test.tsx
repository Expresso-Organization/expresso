// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AgentMessage } from "@expresso/contracts";

import { useFlowingText } from "./useFlowingText";

const user: AgentMessage = { id: "00000000-0000-4000-8000-000000000001", role: "user", text: "공고 찾아 줘", tools: [], createdAt: "2026-12-01T00:00:00.000Z" };
const answer = (text: string): AgentMessage => ({ id: "00000000-0000-4000-8000-000000000002", role: "assistant", text, tools: [], createdAt: "2026-12-01T00:00:01.000Z" });
const shownText = (messages: AgentMessage[]) => messages.at(-1)!.text;

let now = 0;
let queue: FrameRequestCallback[] = [];
const advance = (ms: number) => act(() => {
  for (let t = 0; t < ms; t += 16) {
    now += 16;
    const due = queue; queue = [];
    due.forEach(callback => callback(now));
  }
});

beforeEach(() => {
  now = 0; queue = [];
  vi.spyOn(performance, "now").mockImplementation(() => now);
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => { queue.push(callback); return queue.length; });
  vi.stubGlobal("cancelAnimationFrame", () => { queue = []; });
  vi.stubGlobal("matchMedia", () => ({ matches: false }));
});
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe("useFlowingText", () => {
  it("실행 중에 받은 묶음을 한꺼번에 그리지 않고 고르게 흘린다", () => {
    const { result, rerender } = renderHook(({ messages, running }) => useFlowingText(messages, running), { initialProps: { messages: [user, answer("")], running: true } });
    const chunk = "가".repeat(120);
    rerender({ messages: [user, answer(chunk)], running: true });
    expect(shownText(result.current)).toBe("");
    advance(200);
    const middle = shownText(result.current).length;
    expect(middle).toBeGreaterThan(0);
    expect(middle).toBeLessThan(120);
    advance(1500);
    expect(shownText(result.current)).toBe(chunk);
  });

  it("실행이 끝나면 남은 글을 짧게 마저 흘린다", () => {
    const { result, rerender } = renderHook(({ messages, running }) => useFlowingText(messages, running), { initialProps: { messages: [user, answer("")], running: true } });
    rerender({ messages: [user, answer("나".repeat(300))], running: false });
    advance(600);
    expect(shownText(result.current)).toBe("나".repeat(300));
  });

  it("마지막 메시지가 답변이 아니어도(빈 대화 · 보낸 말뿐) 다시 그리기를 되풀이하지 않는다", () => {
    const { result, rerender } = renderHook(({ messages }) => useFlowingText(messages, false), { initialProps: { messages: [] as AgentMessage[] } });
    expect(result.current).toEqual([]);
    rerender({ messages: [user] });
    expect(result.current).toEqual([user]);
  });

  it("다 끝난 대화를 열면 글이 처음부터 다 보인다", () => {
    const messages = [user, answer("이미 끝난 답")];
    const { result } = renderHook(() => useFlowingText(messages, false));
    expect(result.current).toBe(messages);
  });
});
