"use client";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { DEMO_SCRIPT } from "./script";
import { advance, pickCard, readDemoState, writeDemoState, type DemoPhase, type DemoState } from "./demo-state";
import { MarkCharacter, MARK_SEAT, type MarkMood } from "./MarkCharacter";
import { MarkMotion, settle, type Anchor } from "./flight";
import styles from "./DemoGuide.module.css";

/**
 * 시연 안내 오버레이. `?demo=1`로 연 앱 화면 위에 마크 캐릭터를 띄운다. 앱 레이아웃에 있어 홈 → 대화 이동에도 이어진다.
 *
 * 마크가 볼 곳으로 날아가 그 둘레에 선을 긋고(화면은 칠하지 않는다), 입력창에 대본을 타이핑하고, 발표자가 누를 보내기 단추를 두드린다.
 * 답이 오는 동안 김을 올리고, 답이 끝나면 새 카드로 날아가 비춘다. 누르는 것은 발표자다 — 오버레이는 마크 말고는 포인터를 받지 않는다.
 * 마크를 누르거나 리모컨의 → · PageDown을 누르면 다음으로 간다(보내기 단계에서는 보낸다). Esc는 숨기기 · 다시 보이기다.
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

const MOOD: Record<DemoPhase, MarkMood> = { intro: "idle", type: "type", send: "tap", brew: "brew", look: "look", done: "idle" };
/** 발표장 화면에서 멀리서도 보이는 크기. 그림 상자 기준이고 컵은 그 절반 남짓이다. */
const SIZE = { large: 104, small: 76 };

function DemoStage({ state, setState }: { state: DemoState; setState: (update: (current: DemoState | null) => DemoState | null) => void }) {
  const [running, setRunning] = useState(false);
  const layer = useRef<HTMLDivElement>(null);
  const hole = useRef<HTMLDivElement>(null);
  const ripple = useRef<HTMLDivElement>(null);
  const mark = useRef<HTMLDivElement>(null);
  const stretch = useRef<HTMLDivElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const trails = useRef<HTMLDivElement>(null);
  const motion = useRef<MarkMotion | null>(null);
  const phase = useRef(state.phase);
  phase.current = state.phase;
  const line = DEMO_SCRIPT[state.line] ?? "";
  const update = (next: (current: DemoState) => DemoState) => setState(current => (current ? next(current) : current));

  // 단계가 바뀌면 다음 자리로 날아간다.
  useEffect(() => { motion.current?.fly(); }, [state.phase, state.line]);

  // 매 프레임: 비출 곳과 마크의 닻을 다시 재서 따라간다. 스크롤 · 답변이 길어지는 것을 그대로 따라간다.
  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    motion.current = new MarkMotion(mark.current!, stretch.current!, body.current!, trails.current!, reduced);
    const box = { x: 0, y: 0, w: 0, h: 0, r: 18, ready: false };
    let frame = 0;
    let previous = performance.now();
    const tick = (now: number) => {
      const scene = measure(phase.current);
      const elapsed = now - previous;
      previous = now;
      if (scene.spot) {
        const target = scene.spot;
        const follow = box.ready && !reduced ? settle(elapsed, 80) : 1;
        box.x += (target.x - box.x) * follow; box.y += (target.y - box.y) * follow;
        box.w += (target.w - box.w) * follow; box.h += (target.h - box.h) * follow;
        box.ready = true;
        Object.assign(hole.current!.style, { left: `${box.x}px`, top: `${box.y}px`, width: `${box.w}px`, height: `${box.h}px`, borderRadius: `${target.r}px` });
      }
      layer.current!.dataset.dim = scene.spot ? "true" : "false";
      if (scene.tap) Object.assign(ripple.current!.style, { left: `${scene.tap.x}px`, top: `${scene.tap.y}px` });
      ripple.current!.dataset.on = scene.tap ? "true" : "false";
      setRunning(isRunning());
      motion.current!.frame(now, scene.anchor);
      const m = motion.current!;
      const look = motion.current!.flying ? scene.anchor : scene.look;
      const dx = look.x - m.x; const dy = look.y - m.y; const d = Math.hypot(dx, dy) || 1;
      mark.current!.style.setProperty("--gx", (dx / Math.max(d, 60)).toFixed(3));
      mark.current!.style.setProperty("--gy", (dy / Math.max(d, 60)).toFixed(3));
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, []);

  // 타이핑: 대본의 말을 한 글자씩 입력창에 넣고, 다 치면 보내기 단추를 짚는다.
  useEffect(() => {
    if (state.phase !== "type" || running) return;
    let cancelled = false;
    composerInput()?.focus({ preventScroll: true });
    typeInto("");
    const chars = [...line];
    let at = 0;
    let timer = 0;
    const step = () => {
      if (cancelled) return;
      at += 1;
      typeInto(chars.slice(0, at).join(""));
      motion.current?.hop();
      if (at >= chars.length) { timer = window.setTimeout(() => { if (!cancelled) update(current => ({ ...current, phase: "send", sentAssistants: assistantCount() })); }, 450); return; }
      const next = chars[at - 1] === " " ? 150 : 62 + Math.random() * 46;
      timer = window.setTimeout(step, next);
    };
    timer = window.setTimeout(step, 700);
    return () => { cancelled = true; window.clearTimeout(timer); };
    // 대본의 말과 단계가 정한다. 실행 중이던 답이 끝나면 그때 친다.
  }, [state.phase, state.line, running]);

  // 보내기: 발표자가 실제 단추를 누르면 답이 시작된다. 그 순간 우려내기로 간다.
  useEffect(() => {
    if (state.phase === "send" && running) update(current => ({ ...current, phase: "brew" }));
  }, [state.phase, running]);

  // 우려내기: 답이 끝나고(실행이 멈춘 채 잠시 지나고) 새 답변이 늘었으면 카드로 간다. 다시 마운트돼 대화를 불러오는 중에는 넘어가지 않는다.
  useEffect(() => {
    if (state.phase !== "brew" || running) return;
    const timer = window.setTimeout(() => {
      if (assistantCount() > state.sentAssistants) {
        update(current => ({ ...current, phase: "look" }));
        const card = pickCard(lastAssistant());
        card?.scrollIntoView({ behavior: "smooth", block: "center" });
      }
    }, 700);
    return () => window.clearTimeout(timer);
  }, [state.phase, state.sentAssistants, running]);

  // 다음으로: 마크를 누르거나 리모컨 키를 누를 때. 보내기 단계에서는 실제 보내기 단추를 누른다.
  const next = () => {
    if (phase.current === "send") { sendButton()?.click(); return; }
    update(current => advance(current, DEMO_SCRIPT.length));
  };

  // 리모컨: → · PageDown은 다음으로. Esc는 숨기기.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") { event.preventDefault(); update(current => ({ ...current, hidden: !current.hidden })); return; }
      if (event.key !== "ArrowRight" && event.key !== "PageDown") return;
      event.preventDefault();
      if (!event.repeat) next();
    };
    window.addEventListener("keydown", onKey, { capture: true });
    return () => window.removeEventListener("keydown", onKey, { capture: true });
  }, []);

  // 누를 수 있는 단계: 소개 · 보내기 · 카드 비추기. 소개와 카드 비추기에서는 마크 둘레에 물결이 퍼져 누를 곳이 마크임을 알린다.
  const clickable = state.phase === "intro" || state.phase === "send" || state.phase === "look";
  const calling = state.phase === "intro" || state.phase === "look";

  return (
    <div ref={layer} className={styles.layer} data-hidden={state.hidden || undefined} data-phase={state.phase} aria-hidden="true">
      <div ref={hole} className={styles.hole} />
      <div ref={ripple} className={styles.ripple}><span /><span /></div>
      <div ref={trails} className={styles.trails} />
      <div
        ref={mark}
        className={styles.mark}
        data-mood={MOOD[state.phase]}
        data-clickable={clickable || undefined}
        data-call={calling || undefined}
        // 입력창의 포커스를 빼앗지 않는다. 보내기 단계에서 마크를 눌러도 입력한 글이 그대로 간다.
        onPointerDown={event => event.preventDefault()}
        onClick={() => { if (clickable) next(); }}
      >
        <div ref={stretch} className={styles.stretch}>
          <div ref={body} className={styles.body}><span className={styles.call} /><MarkCharacter /></div>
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
/** React가 관리하는 입력창에 글을 넣는다. 값을 직접 바꾸고 입력 이벤트를 보내야 화면의 상태가 따라온다. */
function typeInto(text: string) {
  const input = composerInput();
  if (!input) return;
  Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")?.set?.call(input, text);
  input.dispatchEvent(new Event("input", { bubbles: true }));
}
const assistantCount = () => document.querySelectorAll('[data-slot="aui_assistant-message-root"]').length;
const lastAssistant = () => [...document.querySelectorAll('[data-slot="aui_assistant-message-root"]')].at(-1) ?? null;

interface Scene { anchor: Anchor; look: { x: number; y: number }; spot: { x: number; y: number; w: number; h: number; r: number } | null; tap: { x: number; y: number } | null }

/** 단계마다 비출 곳, 마크가 앉을 곳, 마크가 볼 곳을 지금 화면에서 잰다. */
function measure(phase: DemoPhase): Scene {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const shell = composerBox();
  const inside = (x: number, y: number, size: number) => ({ x: Math.min(Math.max(x, size * 0.6), vw - size * 0.6), y: Math.min(Math.max(y, size * 0.6), vh - size * 0.6), size });
  const spotOf = (element: Element | null, pad: number, radius: number) => {
    if (!element) return null;
    const rect = element.getBoundingClientRect();
    const top = Math.max(rect.top - pad, 8);
    const bottom = Math.min(rect.bottom + pad, vh - 8);
    return { x: rect.left - pad, y: top, w: rect.width + pad * 2, h: Math.max(bottom - top, 0), r: radius };
  };
  const audience = { x: vw / 2, y: vh * 0.9 };
  // 비춘 곳의 윗변 오른쪽에 앉는다. 컵 바닥이 윗변에 닿는다.
  const perch = (spot: { x: number; y: number; w: number }, size: number) => inside(spot.x + spot.w - size * 0.62, spot.y - size * (MARK_SEAT - 0.5) + 3, size);

  if (phase === "type" && shell) {
    const input = composerInput();
    const box = (input ?? shell).getBoundingClientRect();
    const caret = input ? caretX(input) : box.left;
    const size = SIZE.small;
    const top = shell.getBoundingClientRect().top;
    return { anchor: inside(caret + size * 0.15, top - size * (MARK_SEAT - 0.5) + 6, size), look: { x: caret, y: box.top + box.height / 2 }, spot: spotOf(shell, 10, 30), tap: null };
  }
  if (phase === "send" && shell) {
    const send = sendButton() ?? shell;
    const rect = send.getBoundingClientRect();
    const size = SIZE.small;
    const center = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    return { anchor: inside(center.x - size * 0.42, center.y - size * 0.72, size), look: center, spot: spotOf(shell, 10, 30), tap: center };
  }
  if (phase === "brew") {
    const message = lastAssistant();
    const rect = message?.getBoundingClientRect();
    const size = SIZE.large;
    const spot = spotOf(message, 14, 22);
    if (rect && spot) return { anchor: perch(spot, size), look: { x: rect.left + rect.width * 0.3, y: Math.min(rect.bottom, vh - 120) }, spot, tap: null };
  }
  if (phase === "look") {
    const card = pickCard(lastAssistant());
    const spot = spotOf(card, 12, 18);
    if (card && spot) {
      const rect = card.getBoundingClientRect();
      return { anchor: perch(spot, SIZE.large), look: { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }, spot, tap: null };
    }
  }
  if (phase === "done") return { anchor: inside(vw - 70, vh - 86, SIZE.small), look: audience, spot: null, tap: null };
  // 소개: 홈 로고나 대화 머리의 로고 옆에 나타난다.
  const logo = document.querySelector('[data-demo-slot="home-logo"]') ?? document.querySelector('section[aria-label="에이전트 채팅"] header');
  const rect = logo?.getBoundingClientRect();
  if (rect && rect.width > 0) return { anchor: inside(rect.right + SIZE.large * 0.85, rect.top + rect.height / 2 - 6, SIZE.large), look: audience, spot: null, tap: null };
  return { anchor: inside(vw / 2, vh * 0.36, SIZE.large), look: audience, spot: null, tap: null };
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
