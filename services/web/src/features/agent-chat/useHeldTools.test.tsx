// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AgentMessage } from "@expresso/contracts";

import { TOOL_HOLD_MS, useHeldTools } from "./useHeldTools";

const tool = (id: string) => ({ id, name: "재료 고르기", status: "complete" as const, summary: "" });
const answer = (...ids: string[]): AgentMessage[] => [{ id: "00000000-0000-4000-8000-000000000002", role: "assistant", text: "", tools: ids.map(tool), createdAt: "2026-12-01T00:00:00.000Z" }];

beforeEach(() => { vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "performance"] }); });
afterEach(() => { vi.useRealTimers(); });

describe("useHeldTools", () => {
  it("방금 붙은 카드는 1초 동안 붙잡고, 불러올 때 있던 카드는 붙잡지 않는다", () => {
    const { result, rerender } = renderHook(({ messages }) => useHeldTools("c1", messages), { initialProps: { messages: answer("old") } });
    expect(result.current.size).toBe(0);
    rerender({ messages: answer("old", "new") });
    expect([...result.current]).toEqual(["new"]);
    act(() => { vi.advanceTimersByTime(TOOL_HOLD_MS + 20); });
    expect(result.current.size).toBe(0);
  });
});
