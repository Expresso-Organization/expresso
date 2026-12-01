"use client";
import type { Route } from "next";
import { useRouter } from "next/navigation";
import { startTransition, useEffect, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import { createPortal } from "react-dom";
import { Icon } from "@/components/ui/Icon";
import { AGENT_CHAT_CLOSE } from "@/features/agent-chat/agent-handoff";
import { DEMO_SCENARIOS } from "./script";
import { advance, canPick, fanPositions, pickCard, play, readDemoState, settle, writeDemoState, type DemoMode, type DemoPhase, type DemoState } from "./demo-state";
import { MarkCharacter, MARK_SEAT, type MarkMood } from "./MarkCharacter";
import { MarkMotion, type Anchor } from "./flight";
import styles from "./DemoGuide.module.css";

/**
 * 시연 안내 오버레이. 관리자가 데모 계정으로 들어간 앱 화면 위에 마크 캐릭터를 띄운다(`DemoGuideGate`). 앱 레이아웃에 있어 홈 → 대화 이동에도 이어진다.
 *
 * 마크를 누르면 화면 안쪽으로 시나리오 메뉴가 부채꼴로 펼쳐진다. 시나리오를 고르면 새 대화를 열고, 마크가 입력창에 그 말을
 * 타이핑하고, 보내기 단추를 짚는다(자동이면 직접 보내고, 직접 보내기면 발표자가 누른다). 답이 오는 동안 커피가 차오르고,
 * 답이 끝나면 새 카드 곁으로 날아가 앉는다. 선택지를 짚는 시나리오(`DemoScenario.choose`)면 답의 첫 선택지를 보내기 단추처럼 짚는다.
 * 카드 곁에 있을 때 새 답이 시작되면(선택지를 눌렀거나 서버가 공고 분석 결과를 알릴 때) 다시 우려내고 그 답을 따라간다. 화면에는 선도 칠도 더하지 않는다. 오버레이는 마크와 메뉴 말고는 포인터를 받지 않는다.
 * 쉬는 동안(소개 · 카드 곁) 마크를 끌면 놓은 자리에 머문다. 다음 시나리오를 재생하면 다시 볼 곳으로 날아간다.
 * 리모컨의 → · PageDown은 다음 시나리오를 재생한다(보내기 단계에서는 보낸다). Esc는 메뉴 닫기, 메뉴가 없으면 숨기기 · 다시 보이기다.
 *
 * 입력창은 둘이다 — 홈 첫 화면의 입력창과 대화 화면의 입력창(assistant-ui). 둘 다 화면의 DOM으로 찾아 같은 방법으로 다룬다:
 * 글은 입력 이벤트로 넣고, 보내기는 실제 단추를 누른다. 답이 오는 중인지는 대화 화면의 「응답 중지」 단추가 있는지로 안다.
 */
export function DemoGuide() {
  const [state, setState] = useState<DemoState | null>(null);
  useEffect(() => {
    const read = readDemoState(window.location.search, window.sessionStorage);
    // 다시 마운트될 때 처음부터 시작하지 않게 주소에서 demo를 걷어 낸다. 진행은 저장된 상태가 잇는다.
    if (new URLSearchParams(window.location.search).has("demo")) {
      const url = new URL(window.location.href);
      url.searchParams.delete("demo");
      window.history.replaceState(window.history.state, "", url);
    }
    setState(read);
  }, []);
  useEffect(() => { if (state) writeDemoState(state, window.sessionStorage); }, [state]);
  if (!state) return null;
  return createPortal(<DemoStage state={state} setState={setState} />, document.body);
}

const MOOD: Record<DemoPhase, MarkMood> = { intro: "idle", open: "idle", type: "type", send: "tap", brew: "brew", choose: "tap", look: "look" };
/** 발표장 화면에서 멀리서도 보이는 크기. 그림 상자 기준이고 컵은 그 절반 남짓이다. */
const SIZE = { large: 104, small: 76 };
/** 컵 가운데가 그림 상자에서 놓인 자리(가운데 기준 비율). 메뉴는 컵에서 펼쳐진다. */
const CUP = { x: 0.419 - 0.5, y: 0.603 - 0.5 };
const MODES: readonly { mode: DemoMode; label: string }[] = [{ mode: "auto", label: "자동 재생" }, { mode: "manual", label: "직접 보내기" }];

function DemoStage({ state, setState }: { state: DemoState; setState: (update: (current: DemoState | null) => DemoState | null) => void }) {
  const router = useRouter();
  const [running, setRunning] = useState(false);
  /** 열린 메뉴의 중심(컵 가운데). 닫혀 있으면 null. */
  const [menu, setMenu] = useState<{ x: number; y: number } | null>(null);
  const mark = useRef<HTMLDivElement>(null);
  const stretch = useRef<HTMLDivElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const motion = useRef<MarkMotion | null>(null);
  const phase = useRef(state.phase);
  phase.current = state.phase;
  const menuOpen = useRef(false);
  /** 쉬는 동안 발표자가 끌어 놓은 자리(마크 가운데, 화면 좌표). 단계가 바뀌면 지운다. */
  const pin = useRef<{ x: number; y: number } | null>(null);
  /** 끌기를 시작한 포인터와, 포인터에서 마크 가운데까지의 거리. 5px 넘게 움직여야 끌기로 친다. */
  const drag = useRef<{ id: number; dx: number; dy: number; startX: number; startY: number; moved: boolean } | null>(null);
  /** 끌기를 마친 뒤 따라오는 클릭은 메뉴를 열지 않는다. */
  const dragged = useRef(false);
  const [dragging, setDragging] = useState(false);
  menuOpen.current = !!menu;
  const prompt = state.scenario === null ? "" : DEMO_SCENARIOS[state.scenario]?.prompt ?? "";
  const update = (next: (current: DemoState) => DemoState) => setState(current => (current ? next(current) : current));

  // 단계가 바뀌면 끌어 놓은 자리를 지우고 다음 자리로 날아간다.
  useEffect(() => { pin.current = null; motion.current?.fly(); }, [state.phase, state.scenario]);

  // 매 프레임: 마크가 앉을 곳(닻)을 다시 재서 따라간다. 답변 · 선택지 · 카드에 앉은 단계는 그 자리에 붙어 늦음 없이 함께 움직인다(스크롤해도 카드와 마크 사이가 변하지 않는다).
  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    motion.current = new MarkMotion(mark.current!, stretch.current!, body.current!, reduced);
    let frame = 0;
    const tick = (now: number) => {
      setRunning(isRunning());
      const held = pin.current && canPick(phase.current) ? keepInside(pin.current.x, pin.current.y, SIZE.large) : null;
      motion.current!.frame(now, held ?? measure(phase.current), !held && STUCK.has(phase.current));
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, []);

  // 새 대화 열기: 대화 화면에 있으면 「새 대화」와 같은 이동으로 홈 첫 화면에 간다. 홈 입력창이 뜨면 타이핑을 시작한다.
  useEffect(() => {
    if (state.phase !== "open") return;
    const params = new URLSearchParams(window.location.search);
    if (window.location.pathname !== "/home" || params.has("chat") || params.has("compose") || params.has("new")) {
      startTransition(() => router.push("/home" as Route, { transitionTypes: [AGENT_CHAT_CLOSE] }));
    }
    const timer = window.setInterval(() => {
      if (document.querySelector('[data-demo-slot="home-composer"] textarea') && !document.querySelector('[data-slot="aui_composer-shell"]')) {
        update(current => (current.phase === "open" ? { ...current, phase: "type" } : current));
      }
    }, 120);
    return () => window.clearInterval(timer);
  }, [state.phase, state.scenario]);

  // 타이핑: 시나리오의 말을 한 글자씩 입력창에 넣고, 다 치면 보내기 단추를 짚는다.
  useEffect(() => {
    if (state.phase !== "type" || running) return;
    let cancelled = false;
    composerInput()?.focus({ preventScroll: true });
    typeInto("");
    const chars = [...prompt];
    let at = 0;
    let timer = 0;
    const step = () => {
      if (cancelled) return;
      at += 1;
      typeInto(chars.slice(0, at).join(""));
      // 글이 차오르는 만큼 컵의 커피도 차오른다.
      mark.current?.style.setProperty("--level", (0.3 + 0.32 * (at / chars.length)).toFixed(3));
      if (at >= chars.length) { timer = window.setTimeout(() => { if (!cancelled) update(current => ({ ...current, phase: "send", sentAssistants: assistantCount() })); }, 450); return; }
      const next = chars[at - 1] === " " ? 150 : 62 + Math.random() * 46;
      timer = window.setTimeout(step, next);
    };
    timer = window.setTimeout(step, 700);
    return () => { cancelled = true; window.clearTimeout(timer); mark.current?.style.removeProperty("--level"); };
    // 시나리오와 단계가 정한다. 실행 중이던 답이 끝나면 그때 친다.
  }, [state.phase, state.scenario, running]);

  // 보내기 · 선택지 짚기: 자동 재생이면 마크가 단추를 한 번 짚은 뒤 누른다. 직접 보내기면 발표자가 누를 때까지 기다린다.
  useEffect(() => {
    if ((state.phase !== "send" && state.phase !== "choose") || state.mode !== "auto") return;
    const timer = window.setTimeout(() => pressTarget(state.phase)?.click(), 1400);
    return () => window.clearTimeout(timer);
  }, [state.phase, state.mode]);
  // 답이 시작되면 우려내기로 간다. 카드 곁에서 시작된 답은 발표자가 누른 카드 단추나 서버가 알린 일(공고 분석 끝)의 답이다.
  useEffect(() => {
    if ((state.phase === "send" || state.phase === "choose" || state.phase === "look") && running) update(current => ({ ...current, phase: "brew" }));
  }, [state.phase, running]);

  // 우려내기: 답이 끝나고(실행이 멈춘 채 잠시 지나고) 새 답변이 늘었으면 카드로 간다. 다시 마운트돼 대화를 불러오는 중에는 넘어가지 않는다.
  useEffect(() => {
    if (state.phase !== "brew" || running) return;
    const timer = window.setTimeout(() => {
      if (assistantCount() > state.sentAssistants) {
        const choice = choiceButton();
        update(current => settle(current, { assistants: assistantCount(), choice: !!choice }));
        const next = choice && state.scenario !== null && DEMO_SCENARIOS[state.scenario]?.choose ? choice : pickCard(lastAssistant());
        next?.scrollIntoView({ behavior: "smooth", block: "center" });
      }
    }, 700);
    return () => window.clearTimeout(timer);
  }, [state.phase, state.scenario, state.sentAssistants, running]);

  const openMenu = () => {
    const m = motion.current;
    if (!m) return;
    setMenu({ x: m.x + m.size * CUP.x, y: m.y + m.size * CUP.y });
  };
  const choose = (scenario: number) => { setMenu(null); update(current => play(current, scenario)); };

  // 리모컨: → · PageDown은 다음 시나리오(보내기 단계에서는 보내기). Esc는 메뉴 닫기, 없으면 숨기기.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        if (menuOpen.current) setMenu(null);
        else update(current => ({ ...current, hidden: !current.hidden }));
        return;
      }
      if (event.key !== "ArrowRight" && event.key !== "PageDown") return;
      event.preventDefault();
      if (event.repeat) return;
      if (phase.current === "send" || phase.current === "choose") { pressTarget(phase.current)?.click(); return; }
      setMenu(null);
      update(current => advance(current, DEMO_SCENARIOS.length));
    };
    window.addEventListener("keydown", onKey, { capture: true });
    return () => window.removeEventListener("keydown", onKey, { capture: true });
  }, []);

  // 마크를 누르면: 기다리는 단계에서는 메뉴를 열고 닫는다. 보내기 · 선택지 짚기 단계에서는 그 단추를 누른다.
  const picking = canPick(state.phase);
  const pressing = state.phase === "send" || state.phase === "choose";
  const clickable = picking || pressing;
  const onMark = () => {
    if (dragged.current) { dragged.current = false; return; }
    if (pressing) { pressTarget(state.phase)?.click(); return; }
    if (!picking) return;
    if (menu) setMenu(null); else openMenu();
  };
  // 끌기: 쉬는 단계에서만. 입력창 포커스를 지키려고 누를 때의 기본 동작은 늘 막는다.
  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    event.preventDefault();
    dragged.current = false;
    const m = motion.current;
    if (!picking || event.button !== 0 || !m) return;
    drag.current = { id: event.pointerId, dx: event.clientX - m.x, dy: event.clientY - m.y, startX: event.clientX, startY: event.clientY, moved: false };
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const current = drag.current;
    if (!current || current.id !== event.pointerId) return;
    if (!current.moved) {
      if (Math.hypot(event.clientX - current.startX, event.clientY - current.startY) < 5) return;
      current.moved = true;
      motion.current!.held = true;
      setMenu(null);
      setDragging(true);
    }
    pin.current = { x: event.clientX - current.dx, y: event.clientY - current.dy };
  };
  const onPointerEnd = (event: PointerEvent<HTMLDivElement>) => {
    const current = drag.current;
    if (!current || current.id !== event.pointerId) return;
    drag.current = null;
    if (!current.moved) return;
    dragged.current = true;
    motion.current!.held = false;
    setDragging(false);
  };

  const arc = menu ? fanPositions(menu, { width: window.innerWidth, height: window.innerHeight }, DEMO_SCENARIOS.length, 215, Math.PI / 7) : [];
  // 첫 시나리오가 위에 오게 — 위에서 아래로 읽힌다.
  const fan = arc.length && arc[0]!.y > arc.at(-1)!.y ? [...arc].reverse() : arc;
  const modeAt = menu ? fanPositions(menu, { width: window.innerWidth, height: window.innerHeight }, 1, 335)[0]! : null;

  return (
    <div className={styles.layer} data-hidden={state.hidden || undefined} data-phase={state.phase} aria-hidden={menu ? undefined : true}>
      {menu ? (
        <>
          {/* 메뉴 밖을 누르면 닫는다. 보이는 칠은 없다. */}
          <div className={styles.catcher} onClick={() => setMenu(null)} />
          <nav className={styles.menu} style={{ left: menu.x, top: menu.y }} aria-label="시연 시나리오">
            {DEMO_SCENARIOS.map((scenario, index) => (
              <button
                key={scenario.label}
                type="button"
                className={styles.item}
                data-current={state.scenario === index || undefined}
                style={{ "--dx": `${fan[index]!.x}px`, "--dy": `${fan[index]!.y}px`, "--i": index } as CSSProperties}
                onPointerDown={event => event.preventDefault()}
                onClick={() => choose(index)}
              >
                <span className={styles.itemIcon}><Icon name={scenario.icon} size={24} /></span>
                <span className={styles.itemLabel}>{scenario.label}</span>
              </button>
            ))}
            {modeAt ? (
              <div className={styles.modes} role="radiogroup" aria-label="재생 방식" style={{ "--dx": `${modeAt.x}px`, "--dy": `${modeAt.y}px`, "--i": DEMO_SCENARIOS.length } as CSSProperties}>
                {MODES.map(({ mode, label }) => (
                  <button key={mode} type="button" role="radio" aria-checked={state.mode === mode} className={styles.mode} onPointerDown={event => event.preventDefault()} onClick={() => update(current => ({ ...current, mode }))}>{label}</button>
                ))}
              </div>
            ) : null}
          </nav>
        </>
      ) : null}
      <div
        ref={mark}
        className={styles.mark}
        data-mood={MOOD[state.phase]}
        data-clickable={clickable || undefined}
        data-open={menu ? true : undefined}
        data-draggable={picking || undefined}
        data-dragging={dragging || undefined}
        // 입력창의 포커스를 빼앗지 않는다. 보내기 단계에서 마크를 눌러도 입력한 글이 그대로 간다.
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
        onClick={onMark}
      >
        <div ref={stretch} className={styles.stretch}>
          <div ref={body} className={styles.body}><MarkCharacter /></div>
        </div>
      </div>
    </div>
  );
}

/** 보이는 입력창. 대화 화면이 있으면 그쪽, 없으면 홈 첫 화면의 입력창이다. */
const composerBox = () => document.querySelector('[data-slot="aui_composer-shell"]') ?? document.querySelector('[data-demo-slot="home-composer"]');
const composerInput = () => composerBox()?.querySelector<HTMLTextAreaElement>("textarea") ?? null;
const sendButton = () => document.querySelector<HTMLButtonElement>(".aui-composer-send") ?? composerBox()?.querySelector<HTMLButtonElement>('button[type="submit"]') ?? null;
const isRunning = () => !!document.querySelector(".aui-composer-cancel");
/** 마지막 답변의 열린 단일 선택지 중 첫 단추(`ChoicePart`). 답했거나 보내는 중이면 단추가 꺼져 있어 없다. */
const choiceButton = () => lastAssistant()?.querySelector<HTMLButtonElement>('section[aria-label="선택지 질문"][data-state="open"] button[role="radio"]:not(:disabled)') ?? null;
/** 보내기 · 선택지 짚기 단계에서 마크가 누를 단추. */
const pressTarget = (phase: DemoPhase) => (phase === "choose" ? choiceButton() : phase === "send" ? sendButton() : null);
/** React가 관리하는 입력창에 글을 넣는다. 값을 직접 바꾸고 입력 이벤트를 보내야 화면의 상태가 따라온다. */
function typeInto(text: string) {
  const input = composerInput();
  if (!input) return;
  Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")?.set?.call(input, text);
  input.dispatchEvent(new Event("input", { bubbles: true }));
}
const assistantCount = () => document.querySelectorAll('[data-slot="aui_assistant-message-root"]').length;
const lastAssistant = () => [...document.querySelectorAll('[data-slot="aui_assistant-message-root"]')].at(-1) ?? null;

/** 내용에 붙어 앉는 단계. 닻을 늦음 없이 따르고, 대상이 화면 밖으로 나가면 마크도 같이 나간다. */
const STUCK = new Set<DemoPhase>(["brew", "choose", "look"]);

/** 내용에 붙은 자리. 좌우만 화면 안으로 들이고 위아래는 대상을 그대로 따른다 — 대상이 스크롤로 나가면 마크도 같이 나간다. */
function attach(x: number, y: number, size: number): Anchor {
  return { x: Math.min(Math.max(x, size * 0.6), window.innerWidth - size * 0.6), y, size };
}

/** 마크가 화면 밖으로 나가지 않게 가운데 자리를 가장자리 안으로 들인다. */
function keepInside(x: number, y: number, size: number): Anchor {
  return { x: Math.min(Math.max(x, size * 0.6), window.innerWidth - size * 0.6), y: Math.min(Math.max(y, size * 0.6), window.innerHeight - size * 0.6), size };
}

/** 단계마다 마크가 앉을 곳(닻)을 지금 화면에서 잰다. */
function measure(phase: DemoPhase): Anchor {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const shell = composerBox();
  const inside = keepInside;
  // 대상의 윗변 오른쪽에 앉는다. 컵 바닥이 윗변에 닿고, 스크롤하면 대상과 함께 움직인다.
  const perch = (element: Element | null, pad: number, size: number) => {
    if (!element) return null;
    const rect = element.getBoundingClientRect();
    return attach(rect.right + pad - size * 0.62, rect.top - pad - size * (MARK_SEAT - 0.5) + 3, size);
  };

  if (phase === "type" && shell) {
    const input = composerInput();
    const caret = input ? caretX(input) : shell.getBoundingClientRect().left;
    const size = SIZE.small;
    return inside(caret + size * 0.15, shell.getBoundingClientRect().top - size * (MARK_SEAT - 0.5) + 6, size);
  }
  if (phase === "send" && shell) {
    const rect = (sendButton() ?? shell).getBoundingClientRect();
    const size = SIZE.small;
    return inside(rect.left + rect.width / 2 - size * 0.42, rect.top + rect.height / 2 - size * 0.72, size);
  }
  // 선택지는 단추 오른쪽 끝에 앉는다 — 선택지 글을 가리지 않는다. 보내는 중이라 단추가 꺼지면 답변 위로 물러난다.
  const choice = phase === "choose" ? choiceButton() : null;
  if (choice) {
    const rect = choice.getBoundingClientRect();
    const size = SIZE.small;
    return attach(rect.right - size * 0.42, rect.top + rect.height / 2 - size * 0.72, size);
  }
  if (phase === "brew" || phase === "choose") {
    const anchor = perch(lastAssistant(), 14, SIZE.large);
    if (anchor) return anchor;
  }
  if (phase === "look") {
    const anchor = perch(pickCard(lastAssistant()), 12, SIZE.large);
    if (anchor) return anchor;
  }
  // 소개 · 새 대화로 가는 중: 홈 로고나 대화 머리의 로고 옆에 나타난다.
  const logo = document.querySelector('[data-demo-slot="home-logo"]') ?? document.querySelector('section[aria-label="에이전트 채팅"] header');
  const rect = logo?.getBoundingClientRect();
  if (rect && rect.width > 0) return inside(rect.right + SIZE.large * 0.85, rect.top + rect.height / 2 - 6, SIZE.large);
  return inside(vw / 2, vh * 0.36, SIZE.large);
}

let ruler: CanvasRenderingContext2D | null = null;
/** 입력창 글의 끝 자리. 줄이 넘어가면 마지막 줄 안에서 잰다. */
function caretX(input: HTMLTextAreaElement) {
  const style = getComputedStyle(input);
  const rect = input.getBoundingClientRect();
  const left = rect.left + parseFloat(style.paddingLeft);
  const width = rect.width - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
  ruler ??= document.createElement("canvas").getContext("2d");
  if (!ruler || width <= 0) return left;
  // 계산된 `font` 줄임값은 줄 높이 · 늘이기를 담아 캔버스가 거절할 때가 있다. 캔버스가 받는 네 칸만 쓴다.
  ruler.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
  const text = ruler.measureText(input.value).width;
  return left + (text <= width ? text : text % width);
}
