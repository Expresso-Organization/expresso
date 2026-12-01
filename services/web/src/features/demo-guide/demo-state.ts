import { DEMO_SCENARIOS } from "./script";

/**
 * 시연 진행 상태.
 *
 * 오버레이는 관리자가 데모(더미) 계정으로 들어갔을 때만 그려진다(`DemoGuideGate`). 그 계정에서는 주소에 아무것도 없어도 켜진다.
 * `?demo=0`이면 이 탭에서 끄고, `?demo=1`이면 처음부터 다시 켠다.
 * 홈은 첫 말을 보내면 주소가 `?chat=…`으로 바뀌며 대화 화면을 다시 마운트한다. 그래서 상태를 컴포넌트에만 두지 않고
 * 탭 안(sessionStorage)에 둔다.
 */
export type DemoPhase =
  /** 마크가 나타나 기다린다. 마크를 누르면 시나리오 메뉴가 열린다. */
  | "intro"
  /** 고른 시나리오를 새 대화에서 시작하려고 홈 첫 화면으로 간다. */
  | "open"
  /** 입력창에 시나리오의 말을 타이핑한다. */
  | "type"
  /** 보내기 단추를 짚는다. 자동이면 마크가 보내고, 직접이면 발표자가 누르기를 기다린다. */
  | "send"
  /** 답이 만들어지는 동안 우려낸다. */
  | "brew"
  /** 답의 첫 선택지를 짚는다(`DemoScenario.choose`). 자동이면 마크가 누르고, 직접이면 발표자가 누르기를 기다린다. */
  | "choose"
  /** 새로 뜬 카드 곁에 앉는다. 마크를 누르면 다시 메뉴가 열린다. 새 답이 시작되면 다시 우려낸다. */
  | "look";

/** 자동: 타이핑부터 보내기 · 카드까지 마크가 진행한다. 직접: 보내기는 발표자가 누른다. */
export type DemoMode = "auto" | "manual";

export interface DemoState {
  /** 재생 중이거나 마지막으로 재생한 시나리오의 번호. 아직 고르지 않았으면 null. */
  scenario: number | null;
  phase: DemoPhase;
  mode: DemoMode;
  /** Esc로 숨겼는가. */
  hidden: boolean;
  /** 보내기 직전(또는 앞선 답을 마친 때) 화면에 있던 답변의 수. 다시 마운트된 뒤 새 답이 왔는지 이 수와 견준다. */
  sentAssistants: number;
}

type DemoStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;

export const DEMO_STORAGE_KEY = "ex-demo-guide";
const PHASES: readonly DemoPhase[] = ["intro", "open", "type", "send", "brew", "choose", "look"];
const fresh = (mode: DemoMode = "auto"): DemoState => ({ scenario: null, phase: "intro", mode, hidden: false, sentAssistants: 0 });

/** `?demo=0`으로 끈 탭에 남기는 값. 다시 마운트돼도 켜지지 않게 한다. */
const OFF = "off";

/** 주소와 저장된 상태로 시연을 켤지 정한다. 꺼져 있으면 null. 저장된 것도 끈 기록도 없으면 처음부터 켠다. */
export function readDemoState(search: string, storage: DemoStorage | null): DemoState | null {
  const flag = new URLSearchParams(search).get("demo");
  if (flag === "0") { storage?.setItem(DEMO_STORAGE_KEY, OFF); return null; }
  const raw = storage?.getItem(DEMO_STORAGE_KEY) ?? null;
  const saved = parse(raw);
  // ?demo=1로 다시 켜도 고른 재생 방식은 이어 받는다.
  if (flag !== null || (raw !== OFF && !saved)) { const state = fresh(saved?.mode); storage?.setItem(DEMO_STORAGE_KEY, JSON.stringify(state)); return state; }
  return saved;
}

function parse(raw: string | null): DemoState | null {
  try {
    const saved = JSON.parse(raw ?? "null") as Partial<DemoState> | null;
    if (!saved || !PHASES.includes(saved.phase as DemoPhase)) return null;
    const scenario = typeof saved.scenario === "number" ? saved.scenario : null;
    // 시나리오가 필요한 단계인데 시나리오가 없으면 깨진 값이다.
    if (scenario === null && saved.phase !== "intro") return null;
    return { scenario, phase: saved.phase as DemoPhase, mode: saved.mode === "manual" ? "manual" : "auto", hidden: !!saved.hidden, sentAssistants: typeof saved.sentAssistants === "number" ? saved.sentAssistants : 0 };
  } catch { return null; }
}

export function writeDemoState(state: DemoState, storage: DemoStorage | null) {
  try { storage?.setItem(DEMO_STORAGE_KEY, JSON.stringify(state)); } catch { /* 저장하지 못해도 이 화면의 시연은 이어진다. */ }
}

/** 메뉴에서 시나리오를 고른다. 어느 단계에서든 새 대화로 처음부터 재생한다. */
export function play(state: DemoState, scenario: number): DemoState {
  return { ...state, scenario, phase: "open", sentAssistants: 0 };
}

/**
 * 답이 끝났을 때 다음 단계. 시나리오가 선택지를 짚고(`choose`) 마지막 답에 열린 선택지가 있으면 choose, 아니면 look이다.
 * 지금의 답변 수를 적어 둔다 — 그 뒤에 새 답이 시작되면(선택지를 눌렀거나 서버가 결과를 알릴 때) 다시 우려내고, 이 수보다 늘어야 넘어간다.
 */
export function settle(state: DemoState, screen: { assistants: number; choice: boolean }): DemoState {
  const choose = screen.choice && state.scenario !== null && !!DEMO_SCENARIOS[state.scenario]?.choose;
  return { ...state, phase: choose ? "choose" : "look", sentAssistants: screen.assistants };
}

/** 메뉴를 열 수 있는 단계. 재생 중(타이핑 · 보내기 · 우려내기 · 선택지 짚기)에는 열지 않는다. */
export const canPick = (phase: DemoPhase) => phase === "intro" || phase === "look";

/** 리모컨의 다음: 기다리는 단계에서 다음 시나리오를 재생한다. 마지막 시나리오 뒤에는 넘어가지 않는다. */
export function advance(state: DemoState, scenarios: number): DemoState {
  if (!canPick(state.phase)) return state;
  const next = state.scenario === null ? 0 : state.scenario + 1;
  return next < scenarios ? play(state, next) : state;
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
  const isCard = (part: Element) => !part.matches(".aui-md") && !part.querySelector(".aui-md") && height(part) >= 64;
  let card = parts.filter(isCard).at(-1);
  // 카드 여럿을 담은 묶음이면(자식이 모두 카드 크기) 그 안의 마지막 카드로 내려간다. 카드 하나의 머리 · 꼬리 줄은 작아서 여기서 멈춘다.
  while (card && card.children.length > 1 && [...card.children].every(isCard)) card = card.lastElementChild!;
  return card ?? zones[0] ?? root;
}

/**
 * 메뉴 항목의 자리. 마크에서 화면 가운데 쪽으로 반원 부채꼴을 펼친다 — 마크가 화면 가장자리에 있어도 잘리지 않는다.
 * 항목 사이 각도는 `step`(라디안)이고, 가운데 항목이 화면 가운데를 향한다. 구석에서 열어 항목이 화면 밖(가장자리에서 `margin` 안)으로
 * 나가면, 나가는 양이 가장 적은 쪽으로 부채꼴 전체를 조금씩 돌린다. 같으면 덜 돌린 쪽을 고른다.
 * 돌려도 남는 항목은 가장자리 안으로 밀어 넣는다.
 */
export function fanPositions(origin: { x: number; y: number }, view: { width: number; height: number }, count: number, radius: number, step = Math.PI / 6.5, margin = 56) {
  const toward = Math.atan2(view.height / 2 - origin.y, view.width / 2 - origin.x);
  const at = (turn: number) => {
    const first = toward + turn - (step * (count - 1)) / 2;
    return Array.from({ length: count }, (_, index) => {
      const angle = first + step * index;
      return { x: Math.cos(angle) * radius, y: Math.sin(angle) * radius };
    });
  };
  const overflow = (items: { x: number; y: number }[]) => items.reduce((sum, item) => {
    const x = origin.x + item.x;
    const y = origin.y + item.y;
    return sum + Math.max(margin - x, 0) + Math.max(x - (view.width - margin), 0) + Math.max(margin - y, 0) + Math.max(y - (view.height - margin), 0);
  }, 0);
  let best = { turn: 0, items: at(0), cost: overflow(at(0)) };
  for (let degree = 5; degree <= 90 && best.cost > 0; degree += 5) {
    for (const turn of [degree, -degree].map(value => (value * Math.PI) / 180)) {
      const items = at(turn);
      const cost = overflow(items);
      if (cost < best.cost) best = { turn, items, cost };
    }
  }
  // 돌려도 다 들어가지 않는 구석이면 남는 항목만 화면 안쪽으로 밀어 넣는다.
  return best.items.map(item => ({
    x: Math.min(Math.max(origin.x + item.x, margin), view.width - margin) - origin.x,
    y: Math.min(Math.max(origin.y + item.y, margin), view.height - margin) - origin.y,
  }));
}
