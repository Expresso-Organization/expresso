/**
 * 시연 진행 상태.
 *
 * 홈은 첫 말을 보내면 주소가 `?chat=…`으로 바뀌며 대화 화면을 다시 마운트한다. 그래서 상태를 컴포넌트에만 두지 않고
 * 탭 안(sessionStorage)에 둔다. `?demo=1`로 열면 처음부터, `?demo=0`이면 끈다.
 */
export type DemoPhase =
  /** 마크가 나타나 기다린다. */
  | "intro"
  /** 입력창에 대본의 말을 타이핑한다. */
  | "type"
  /** 보내기 단추를 짚고 발표자가 누르기를 기다린다. */
  | "send"
  /** 답이 만들어지는 동안 우려낸다. */
  | "brew"
  /** 새로 뜬 카드를 비춘다. */
  | "look"
  /** 대본을 다 했다. 구석으로 물러난다. */
  | "done";

export interface DemoState {
  /** 대본의 몇 번째 말인가. */
  line: number;
  phase: DemoPhase;
  /** Esc로 숨겼는가. */
  hidden: boolean;
  /** 보내기 직전 화면에 있던 답변의 수. 다시 마운트된 뒤 새 답이 왔는지 이 수와 견준다. */
  sentAssistants: number;
}

type DemoStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;

export const DEMO_STORAGE_KEY = "ex-demo-guide";
const PHASES: readonly DemoPhase[] = ["intro", "type", "send", "brew", "look", "done"];
const fresh = (): DemoState => ({ line: 0, phase: "intro", hidden: false, sentAssistants: 0 });

/** 주소와 저장된 상태로 시연을 켤지 정한다. 꺼져 있으면 null. */
export function readDemoState(search: string, storage: DemoStorage | null): DemoState | null {
  const flag = new URLSearchParams(search).get("demo");
  if (flag === "0") { storage?.removeItem(DEMO_STORAGE_KEY); return null; }
  if (flag !== null) { const state = fresh(); storage?.setItem(DEMO_STORAGE_KEY, JSON.stringify(state)); return state; }
  try {
    const saved = JSON.parse(storage?.getItem(DEMO_STORAGE_KEY) ?? "null") as Partial<DemoState> | null;
    if (!saved || typeof saved.line !== "number" || !PHASES.includes(saved.phase as DemoPhase)) return null;
    return { line: saved.line, phase: saved.phase as DemoPhase, hidden: !!saved.hidden, sentAssistants: typeof saved.sentAssistants === "number" ? saved.sentAssistants : 0 };
  } catch { return null; }
}

export function writeDemoState(state: DemoState, storage: DemoStorage | null) {
  try { storage?.setItem(DEMO_STORAGE_KEY, JSON.stringify(state)); } catch { /* 저장하지 못해도 이 화면의 시연은 이어진다. */ }
}

/** 발표자가 다음으로 넘길 때. 소개에서는 첫 말 타이핑으로, 카드를 비추는 중이면 다음 말이나 끝으로 간다. */
export function advance(state: DemoState, lines: number): DemoState {
  if (state.phase === "intro") return { ...state, phase: lines > 0 ? "type" : "done" };
  if (state.phase === "look") return state.line + 1 < lines ? { ...state, line: state.line + 1, phase: "type" } : { ...state, phase: "done" };
  return state;
}

/**
 * 답변에서 비출 카드. 글(`.aui-md`)이 아니고 높이가 있는 마지막 부품이다. 카드가 없으면 답변 본문을 비춘다.
 * 부품은 본문과, 도구 아래에 붙는 꼬리(footer) 두 곳에 있다.
 */
export function pickCard(root: Element | null, height: (element: Element) => number = element => element.getBoundingClientRect().height): Element | null {
  if (!root) return null;
  const zones = ["aui_assistant-message-content", "aui_assistant-message-footer"]
    .map(slot => root.querySelector(`[data-slot="${slot}"]`))
    .filter((zone): zone is Element => !!zone);
  const parts = zones.flatMap(zone => [...zone.children]);
  const cards = parts.filter(part => !part.matches(".aui-md") && !part.querySelector(".aui-md") && height(part) >= 64);
  return cards.at(-1) ?? zones[0] ?? root;
}
