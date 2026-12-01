// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { advance, canPick, DEMO_STORAGE_KEY, fanPositions, pickCard, play, readDemoState, settle, writeDemoState, type DemoState } from "./demo-state";
import { DEMO_SCENARIOS } from "./script";

const memory = () => { const rows = new Map<string, string>(); return { rows, getItem: (key: string) => rows.get(key) ?? null, setItem: (key: string, value: string) => { rows.set(key, value); }, removeItem: (key: string) => { rows.delete(key); } }; };
const at = (scenario: number | null, phase: DemoState["phase"], mode: DemoState["mode"] = "auto"): DemoState => ({ scenario, phase, mode, hidden: false, sentAssistants: 0 });

describe("시연 켜기와 이어가기", () => {
  it("데모 계정에서는 주소에 아무것도 없어도 처음부터 켠다", () => {
    const storage = memory();
    expect(readDemoState("?chat=abc", storage)).toEqual(at(null, "intro"));
    expect(storage.rows.has(DEMO_STORAGE_KEY)).toBe(true);
  });
  it("주소가 바뀌어 다시 마운트돼도 저장된 단계를 이어 받는다", () => {
    const storage = memory();
    const sent: DemoState = { ...at(1, "send", "manual"), sentAssistants: 2 };
    writeDemoState(sent, storage);
    expect(readDemoState("?chat=abc", storage)).toEqual(sent);
  });
  it("?demo=1로 다시 켜면 처음부터, 고른 재생 방식은 이어 받는다", () => {
    const storage = memory();
    writeDemoState(at(2, "look", "manual"), storage);
    expect(readDemoState("?demo=1", storage)).toEqual(at(null, "intro", "manual"));
  });
  it("?demo=0이면 이 탭에서 끄고, 다시 마운트돼도 꺼져 있다가 ?demo=1로 다시 켠다", () => {
    const storage = memory();
    readDemoState("", storage);
    expect(readDemoState("?demo=0", storage)).toBeNull();
    expect(readDemoState("?chat=abc", storage)).toBeNull();
    expect(readDemoState("?demo=1", storage)).toEqual(at(null, "intro"));
  });
  it("깨진 저장값은 버리고 처음부터 켠다", () => {
    const storage = memory();
    for (const broken of ["{\"scenario\":0,\"phase\":\"fly\"}", "{\"scenario\":null,\"phase\":\"type\"}", "{"]) {
      storage.setItem(DEMO_STORAGE_KEY, broken);
      expect(readDemoState("", storage)).toEqual(at(null, "intro"));
    }
  });
});

describe("시나리오 고르기와 다음으로 넘기기", () => {
  it("고르면 어느 단계에서든 새 대화로 처음부터 재생한다. 재생 방식은 그대로다", () => {
    expect(play({ ...at(0, "look", "manual"), sentAssistants: 3 }, 4)).toEqual(at(4, "open", "manual"));
  });
  it("메뉴는 기다리는 단계(소개 · 카드)에서만 연다", () => {
    expect((["intro", "look"] as const).every(canPick)).toBe(true);
    expect((["open", "type", "send", "brew"] as const).some(canPick)).toBe(false);
  });
  it("리모컨: 소개 → 첫 시나리오, 카드 → 다음 시나리오, 마지막 카드에서는 그대로", () => {
    expect(advance(at(null, "intro"), 3)).toMatchObject({ scenario: 0, phase: "open" });
    expect(advance(at(0, "look"), 3)).toMatchObject({ scenario: 1, phase: "open" });
    expect(advance(at(2, "look"), 3)).toEqual(at(2, "look"));
  });
  it("재생 중(새 대화 · 타이핑 · 보내기 · 우려내기)에는 넘기지 않는다", () => {
    for (const phase of ["open", "type", "send", "brew"] as const) expect(advance(at(0, phase), 3)).toEqual(at(0, phase));
  });
  it("시나리오마다 메뉴 이름 · 아이콘 · 말이 있고 이름이 겹치지 않는다", () => {
    expect(DEMO_SCENARIOS.length).toBeGreaterThanOrEqual(4);
    expect(DEMO_SCENARIOS.every(item => item.label && item.icon && item.prompt.trim() === item.prompt && item.prompt.length > 0)).toBe(true);
    expect(new Set(DEMO_SCENARIOS.map(item => item.label)).size).toBe(DEMO_SCENARIOS.length);
  });
});

describe("메뉴 부채꼴", () => {
  const view = { width: 1440, height: 900 };
  it("가운데 항목이 화면 가운데를 향하고, 모든 항목이 반지름만큼 떨어진다", () => {
    const origin = { x: 1000, y: 450 };
    const items = fanPositions(origin, view, 5, 150);
    for (const item of items) expect(Math.hypot(item.x, item.y)).toBeCloseTo(150);
    const middle = items[2]!;
    const toward = { x: view.width / 2 - origin.x, y: view.height / 2 - origin.y };
    expect(Math.atan2(middle.y, middle.x)).toBeCloseTo(Math.atan2(toward.y, toward.x));
  });
  it("오른쪽 위 구석에서 열어도 모든 항목이 가장자리 안에 들어온다", () => {
    const origin = { x: 1380, y: 60 };
    for (const item of fanPositions(origin, view, 6, 150)) {
      expect(origin.x + item.x).toBeLessThanOrEqual(view.width - 56);
      expect(origin.y + item.y).toBeGreaterThanOrEqual(56);
    }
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
  it("카드 여럿을 담은 묶음이면 그 안의 마지막 카드를 고르고, 카드 안의 머리 · 꼬리 줄로는 내려가지 않는다", () => {
    const root = message(`
      <div data-slot="aui_assistant-message-content">
        <div class="aui-md" data-h="120">답변 글</div>
        <div data-h="640" id="parts">
          <div data-h="300" id="list">목록 카드</div>
          <div data-h="320" id="table"><div data-h="40">머리</div><div data-h="240">표</div><div data-h="30">꼬리</div></div>
        </div>
      </div>`);
    expect(pickCard(root, height)?.id).toBe("table");
  });
  it("카드가 없으면 답변 본문, 답변이 없으면 null", () => {
    const root = message(`<div data-slot="aui_assistant-message-content" id="content"><div data-h="200"><div class="aui-md">글</div></div></div>`);
    expect(pickCard(root, height)?.id).toBe("content");
    expect(pickCard(null, height)).toBeNull();
  });
});

describe("이어지는 답", () => {
  const portfolio = DEMO_SCENARIOS.findIndex(scenario => scenario.choose);
  it("포트폴리오 시나리오만 선택지를 짚는다", () => {
    expect(portfolio).toBeGreaterThanOrEqual(0);
    expect(DEMO_SCENARIOS.filter(scenario => scenario.choose).map(scenario => scenario.label)).toEqual(["포트폴리오"]);
  });
  it("답이 끝났을 때 짚을 선택지가 있으면 choose, 없으면 look으로 가고 지금의 답변 수를 적는다", () => {
    const brewing = { ...at(portfolio, "brew"), sentAssistants: 1 };
    expect(settle(brewing, { assistants: 2, choice: true })).toEqual({ ...brewing, phase: "choose", sentAssistants: 2 });
    expect(settle(brewing, { assistants: 2, choice: false })).toEqual({ ...brewing, phase: "look", sentAssistants: 2 });
  });
  it("선택지를 짚지 않는 시나리오는 선택지가 있어도 look으로 간다", () => {
    const record = DEMO_SCENARIOS.findIndex(scenario => scenario.label === "새 기록");
    expect(settle({ ...at(record, "brew"), sentAssistants: 1 }, { assistants: 2, choice: true }).phase).toBe("look");
  });
  it("choose에서는 메뉴를 열지 않고 리모컨으로 다음 시나리오로 넘어가지 않는다", () => {
    expect(canPick("choose")).toBe(false);
    expect(advance(at(portfolio, "choose"), DEMO_SCENARIOS.length)).toEqual(at(portfolio, "choose"));
  });
  it("choose 단계는 다시 마운트돼도 이어 받는다", () => {
    const storage = memory();
    const choosing = { ...at(portfolio, "choose", "manual"), sentAssistants: 3 };
    writeDemoState(choosing, storage);
    expect(readDemoState("?chat=abc", storage)).toEqual(choosing);
  });
});
