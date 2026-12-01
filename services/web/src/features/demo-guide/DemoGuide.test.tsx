// @vitest-environment jsdom
import { act, cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DEMO_STORAGE_KEY, type DemoState } from "./demo-state";
import { DEMO_SCENARIOS } from "./script";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
// 비행은 화면 크기를 재므로 자리만 받는 가짜로 둔다. 이 테스트는 단계가 어떻게 넘어가는지만 본다.
vi.mock("./flight", () => ({ MarkMotion: class { x = 0; y = 0; size = 104; held = false; frame() {} fly() {} } }));

const { DemoGuide } = await import("./DemoGuide");

const PORTFOLIO = DEMO_SCENARIOS.findIndex(scenario => scenario.label === "포트폴리오");
const RECORD = DEMO_SCENARIOS.findIndex(scenario => scenario.label === "새 기록");

/** 대화 화면을 흉내 낸다: 답변 · 선택지 · 실행 중 표시(「응답 중지」 단추). */
const thread = document.createElement("div");
const answer = (choice?: { onPick: () => void }) => {
  const root = document.createElement("div");
  root.dataset.slot = "aui_assistant-message-root";
  const content = document.createElement("div");
  content.dataset.slot = "aui_assistant-message-content";
  root.append(content);
  if (choice) {
    const section = document.createElement("section");
    section.setAttribute("aria-label", "선택지 질문");
    section.dataset.state = "open";
    for (const label of ["A사 데이터 분석가", "B사 데이터 분석가"]) {
      const button = document.createElement("button");
      button.setAttribute("role", "radio");
      button.textContent = label;
      button.addEventListener("click", () => { button.disabled = true; choice.onPick(); });
      section.append(button);
    }
    content.append(section);
  }
  thread.append(root);
  return root;
};
const setRunning = (on: boolean) => {
  document.querySelector(".aui-composer-cancel")?.remove();
  if (on) { const cancel = document.createElement("button"); cancel.className = "aui-composer-cancel"; thread.append(cancel); }
};
const saved = () => JSON.parse(sessionStorage.getItem(DEMO_STORAGE_KEY)!) as DemoState;
/** 시간을 잘게 나눠 흘린다 — act는 끝날 때 효과를 돌리므로, 한 번에 흘리면 그 사이에 걸어야 할 타이머가 늦게 걸린다. */
const wait = async (ms: number) => { for (let left = ms; left > 0; left -= 20) await act(async () => { vi.advanceTimersByTime(Math.min(20, left)); }); };
const start = async (state: Partial<DemoState>) => {
  sessionStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify({ scenario: PORTFOLIO, phase: "brew", mode: "auto", hidden: false, sentAssistants: 1, ...state }));
  render(<DemoGuide />);
  await wait(20);
};

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => setTimeout(() => callback(performance.now()), 16));
  vi.stubGlobal("cancelAnimationFrame", (id: number) => clearTimeout(id));
  vi.stubGlobal("matchMedia", () => ({ matches: false }));
  // jsdom에는 스크롤이 없다.
  Element.prototype.scrollIntoView = () => {};
  thread.replaceChildren();
  document.body.append(thread);
  sessionStorage.clear();
});
afterEach(() => { cleanup(); vi.useRealTimers(); vi.unstubAllGlobals(); });

describe("포트폴리오 시나리오의 이어지는 답", () => {
  it("자동 재생: 첫 공고를 누르고, 제작 카드와 분석 결과 답을 차례로 따라간다", async () => {
    answer();
    const picked = vi.fn(() => setRunning(true));
    answer({ onPick: picked });
    await start({});

    // 첫 답(공고 선택지)이 끝나면 선택지를 짚는다.
    await wait(800);
    expect(saved()).toMatchObject({ phase: "choose", sentAssistants: 2 });

    // 잠시 뒤 마크가 첫 공고를 누르고, 실행이 시작되면 다시 우려낸다.
    await wait(1500);
    expect(picked).toHaveBeenCalledTimes(1);
    expect(saved().phase).toBe("brew");

    // 제작 카드 답이 끝나면 카드 곁에 앉는다.
    answer();
    setRunning(false);
    await wait(800);
    expect(saved()).toMatchObject({ phase: "look", sentAssistants: 3 });

    // 서버가 공고 분석이 끝났다고 알린 답도 따라간다.
    setRunning(true);
    await wait(40);
    expect(saved().phase).toBe("brew");
    answer();
    setRunning(false);
    await wait(800);
    expect(saved()).toMatchObject({ phase: "look", sentAssistants: 4 });
    expect(picked).toHaveBeenCalledTimes(1);
  });

  it("직접 보내기: 선택지 위에서 기다리다가 리모컨 → 로 첫 공고를 누른다", async () => {
    answer();
    const picked = vi.fn(() => setRunning(true));
    answer({ onPick: picked });
    await start({ mode: "manual" });
    await wait(800);
    expect(saved().phase).toBe("choose");

    await wait(3000);
    expect(picked).not.toHaveBeenCalled();

    await act(async () => { window.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight" })); });
    await wait(40);
    expect(picked).toHaveBeenCalledTimes(1);
    expect(saved().phase).toBe("brew");
  });

  it("선택지를 짚지 않는 시나리오는 선택지를 누르지 않고 카드 곁에 앉는다", async () => {
    answer();
    const picked = vi.fn();
    answer({ onPick: picked });
    await start({ scenario: RECORD });
    await wait(3000);
    expect(saved()).toMatchObject({ phase: "look", sentAssistants: 2 });
    expect(picked).not.toHaveBeenCalled();
  });
});
