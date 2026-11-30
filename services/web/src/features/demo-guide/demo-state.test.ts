// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { advance, DEMO_STORAGE_KEY, pickCard, readDemoState, writeDemoState, type DemoState } from "./demo-state";

const memory = () => { const rows = new Map<string, string>(); return { rows, getItem: (key: string) => rows.get(key) ?? null, setItem: (key: string, value: string) => { rows.set(key, value); }, removeItem: (key: string) => { rows.delete(key); } }; };

describe("시연 켜기와 이어가기", () => {
  it("주소에 demo가 없고 저장된 상태도 없으면 끈다", () => {
    expect(readDemoState("?chat=abc", memory())).toBeNull();
  });
  it("?demo=1이면 처음부터 시작하고, 주소가 바뀌어 다시 마운트돼도 저장된 단계를 이어 받는다", () => {
    const storage = memory();
    expect(readDemoState("?demo=1", storage)).toEqual({ line: 0, phase: "intro", hidden: false, sentAssistants: 0 });
    const sent: DemoState = { line: 1, phase: "send", hidden: false, sentAssistants: 2 };
    writeDemoState(sent, storage);
    expect(readDemoState("?chat=abc", storage)).toEqual(sent);
  });
  it("?demo=0이면 끄고 저장된 상태를 지운다. 깨진 저장값은 무시한다", () => {
    const storage = memory();
    readDemoState("?demo=1", storage);
    expect(readDemoState("?demo=0", storage)).toBeNull();
    expect(storage.rows.has(DEMO_STORAGE_KEY)).toBe(false);
    storage.setItem(DEMO_STORAGE_KEY, "{\"line\":0,\"phase\":\"fly\"}");
    expect(readDemoState("", storage)).toBeNull();
    storage.setItem(DEMO_STORAGE_KEY, "{");
    expect(readDemoState("", storage)).toBeNull();
  });
});

describe("다음으로 넘기기", () => {
  const at = (line: number, phase: DemoState["phase"]): DemoState => ({ line, phase, hidden: false, sentAssistants: 0 });
  it("소개 → 첫 말 타이핑, 카드 → 다음 말, 마지막 카드 → 끝", () => {
    expect(advance(at(0, "intro"), 3)).toMatchObject({ line: 0, phase: "type" });
    expect(advance(at(0, "look"), 3)).toMatchObject({ line: 1, phase: "type" });
    expect(advance(at(2, "look"), 3)).toMatchObject({ line: 2, phase: "done" });
  });
  it("타이핑 · 우려내기 중에는 넘기지 않는다", () => {
    for (const phase of ["type", "brew", "done"] as const) expect(advance(at(0, phase), 3)).toEqual(at(0, phase));
  });
});

describe("비출 카드 고르기", () => {
  const message = (html: string) => { const root = document.createElement("div"); root.innerHTML = html; return root; };
  const height = (element: Element) => Number((element as HTMLElement).dataset.h ?? 0);
  it("글이 아니고 높이가 있는 마지막 부품을 고른다. 도구 아래 꼬리의 카드도 본다", () => {
    const root = message(`
      <div data-slot="aui_assistant-message-content">
        <div data-h="40" id="step">작업 흔적</div>
        <div class="aui-md" data-h="120">답변 글</div>
        <div data-h="220" id="diagnosis">진단 카드</div>
      </div>
      <div data-slot="aui_assistant-message-footer"><div data-h="180" id="list">목록 카드</div><div data-h="20">작은 줄</div></div>`);
    expect(pickCard(root, height)?.id).toBe("list");
  });
  it("카드가 없으면 답변 본문, 답변이 없으면 null", () => {
    const root = message(`<div data-slot="aui_assistant-message-content" id="content"><div data-h="200"><div class="aui-md">글</div></div></div>`);
    expect(pickCard(root, height)?.id).toBe("content");
    expect(pickCard(null, height)).toBeNull();
  });
});
