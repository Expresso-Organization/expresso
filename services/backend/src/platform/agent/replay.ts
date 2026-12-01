import { createHash } from "node:crypto";
import { type AgentModelTier, DEFAULT_AGENT_MODEL } from "@expresso/contracts";
import { paced, type ReplayPace } from "../ai/replay.js";

/**
 * 에이전트 대화 한 실행의 녹화와 재생.
 *
 * 녹화는 모델이 정한 것만 적는다 — 한 말과 부른 도구, 그 입력. 재생은 그 순서대로 말을 내보내고 도구 처리기를
 * **지금 서버에서 실제로 다시 부른다.** 그래서 카드와 저장 결과는 지금 계정의 데이터를 가리키고, 없어지는 것은
 * 모델을 기다리는 시간뿐이다. 이벤트(글 · 카드)만 다시 내보내면 카드가 녹화 때 만든 초안을 가리킨다.
 */
export type TapeLine =
  | { type: "text"; text: string }
  /** 모델이 도구 입력을 쓰기 시작한 때. 화면은 여기서 「실행 중」을 그린다. */
  | { type: "start"; tool: string; useId: string }
  | { type: "call"; tool: string; useId: string | null; args: unknown; reply: string; failed: boolean };

export interface AgentTape { version: 1; prompt: string; lines: TapeLine[]; recordedAt: string }

export const isAgentTape = (value: unknown): value is AgentTape =>
  !!value && typeof value === "object" && (value as AgentTape).version === 1 && typeof (value as AgentTape).prompt === "string" && Array.isArray((value as AgentTape).lines);

/**
 * 같은 대화인가를 가르는 키. 사용자가 지금까지 보낸 말의 순서, 고른 모델 등급, 서버가 시작한 실행의 계기로 만든다.
 * 답변의 글과 id는 넣지 않는다 — 재생한 답변은 녹화 때와 id가 달라, 넣으면 둘째 턴부터 키가 어긋난다.
 */
export function agentReplayKey(input: { userId: string; model?: AgentModelTier | undefined; messages: readonly { role: string; text: string; selection?: unknown }[]; event?: { kind: string; title: string } | undefined }): string {
  // 다듬기 화면에서 고른 요소가 다르면 같은 말도 다른 요청이다.
  const said = input.messages.filter(message => message.role === "user").map(message => message.selection ? [message.text.trim(), message.selection] : message.text.trim());
  // 고른 모델 등급이 다르면 다른 답이다. 고르지 않은 것은 기본 등급과 같다.
  const source = JSON.stringify({ userId: input.userId, model: input.model ?? DEFAULT_AGENT_MODEL, said, event: input.event ? [input.event.kind, input.event.title] : null });
  return createHash("sha256").update(source).digest("hex").slice(0, 32);
}

export class TapeRecorder {
  readonly #lines: TapeLine[] = [];
  text(text: string) {
    const last = this.#lines.at(-1);
    if (last?.type === "text") last.text += text; else this.#lines.push({ type: "text", text });
  }
  start(tool: string, useId: string) { this.#lines.push({ type: "start", tool, useId }); }
  call(tool: string, useId: string | null, args: unknown, reply: { content: { text: string }[]; isError?: boolean }) {
    this.#lines.push({ type: "call", tool, useId, args, reply: reply.content.map(part => part.text).join(""), failed: !!reply.isError });
  }
  /** 입력이 스키마에 맞지 않아 처리기에 닿지 못한 호출은 시작만 남는다. 재생할 것이 없으므로 뺀다. */
  finish(prompt: string): AgentTape {
    const called = new Set(this.#lines.flatMap(line => line.type === "call" && line.useId ? [line.useId] : []));
    return { version: 1, prompt, lines: this.#lines.filter(line => line.type !== "start" || called.has(line.useId)), recordedAt: new Date().toISOString() };
  }
}

const ID = /^(?:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}|[0-9a-f]{24})$/i;

/**
 * 녹화 때의 id를 지금의 id로 바꾸는 표.
 *
 * 모델은 프롬프트와 도구 응답에서 본 id만 도구 입력에 쓴다. 새 대화에서 같은 말을 보내면 메시지와 초안의 id가
 * 새로 생기므로, 녹화 때의 자료와 지금 자료를 같은 자리끼리 견주어 달라진 id를 찾는다.
 *
 * **이 대화에서 새로 생긴 id만 배운다.** 검색 결과 · 기록 목록 · 진단 항목처럼 계정에 이미 있는 것을 늘어놓은
 * 목록은 견주지 않는다 — 공고는 매일 들어와 같은 검색도 순서가 달라지고, 자리로 맞추면 녹화 때 고른 공고가
 * 그 자리의 다른 공고로 바뀐다. 지금 자료에 그대로 있는 id도 바꾸지 않는다.
 */
const LISTED = new Set(["list", "items", "review", "diagnosis", "gapReview", "selection", "attachments", "evidence"]);
/** 이미 있는 것을 읽거나 늘어놓는 도구. 응답의 id는 새로 생긴 것이 아니다. */
const READS = /^(?:search_|list_|read_|show_|record_)/;

export class IdMap {
  readonly #map = new Map<string, string>();
  get size() { return this.#map.size; }
  /** `present`는 지금 자료 전체의 글이다. 녹화 때의 id가 여기에 그대로 있으면 계정에 남아 있는 것이라 바꾸지 않는다. */
  learn(before: unknown, now: unknown, present: string) {
    const walk = (left: unknown, right: unknown) => {
      if (typeof left === "string" && typeof right === "string") {
        if (left !== right && ID.test(left) && ID.test(right) && !this.#map.has(left) && !present.includes(left)) this.#map.set(left, right);
      } else if (Array.isArray(left) && Array.isArray(right)) {
        for (let at = 0; at < Math.min(left.length, right.length); at += 1) walk(left[at], right[at]);
      } else if (left && right && typeof left === "object" && typeof right === "object" && !Array.isArray(left) && !Array.isArray(right)) {
        for (const key of Object.keys(left)) if (key in right && !LISTED.has(key)) walk((left as Record<string, unknown>)[key], (right as Record<string, unknown>)[key]);
      }
    };
    walk(before, now);
  }
  /** 프롬프트에서는 이 대화의 메시지와 도구 결과, 이 대화의 제작만 견준다. 검색 상태 · 기억 · 연결 자료는 계정에 이미 있는 것이다. */
  learnPrompt(recorded: string, current: string) {
    const part = (raw: string) => { try { const { conversation, brews } = JSON.parse(raw) as { conversation?: unknown; brews?: unknown }; return { conversation, brews }; } catch { return null; } };
    const before = part(recorded); const now = part(current);
    if (before && now) this.learn(before, now, current);
  }
  /** 무언가를 만드는 도구의 응답에서만 배운다. 뒤의 호출이 방금 만든 초안 · 제작 · 약속의 id를 쓴다. */
  learnReply(tool: string, recorded: string, current: string) {
    if (READS.test(tool)) return;
    try { this.learn(JSON.parse(recorded), JSON.parse(current), current); } catch { /* 글로 온 응답에는 id가 없다. */ }
  }
  text(value: string): string {
    let result = value;
    for (const [before, now] of this.#map) result = result.split(before).join(now);
    return result;
  }
  value<T>(value: T): T { return this.#map.size ? JSON.parse(this.text(JSON.stringify(value ?? null))) as T : value; }
}

/** 재생 중 도구가 녹화 때와 다르게 끝났다. 계정 상태가 달라진 것이므로 이 저장본으로는 맞는 말을 할 수 없다. */
export class ReplayDiverged extends Error {
  constructor(readonly tool: string, reason: string) { super(`replay diverged at ${tool}: ${reason}`); }
}

/**
 * 글은 조각내 흘리고, 도구는 「실행 중」이 눈에 보일 만큼 둔 뒤 부른다.
 * 2026-11-30 로컬 실측(sonnet · 도구 1회 · 답변 150자): 모델 실행 18.3초, 그 가운데 첫 글자까지 10.4초.
 * 재생은 실제보다 빠르되 사람이 따라 읽을 만큼 늦춘다(2026-12-01 시연 리허설: 1초 안에 다 뜨면 녹화를 튼 것처럼 보였다).
 * 첫 출력 전에 생각하는 틈(firstMs)을 두고, 도구는 「실행 중」을 toolMs 보인 뒤 부르고 다음 단계 전에 afterToolMs 쉰다.
 * 글은 초당 약 60자로 흘리고, 덩어리 하나는 길어도 6초 안에 끝낸다. 진단 한 턴(도구 4 · 선택지)이 10초 안팎이다.
 */
export interface AgentReplayPace { text: ReplayPace; toolMs: number; firstMs?: number; afterToolMs?: number }
export const AGENT_PACE: AgentReplayPace = { text: { chunk: 3, stepMs: 50, maxMs: 6_000 }, toolMs: 1_200, firstMs: 1_500, afterToolMs: 400 };

export interface TapePlayer {
  /** 지금 실행의 프롬프트. 녹화 때의 프롬프트와 견주어 id를 맞춘다. */
  prompt: string;
  say(text: string): Promise<void>;
  start(tool: string, useId: string): Promise<void>;
  /** 등록된 처리기를 부른다. 모르는 도구면 null. */
  call(tool: string, args: unknown, useId: string | null): Promise<{ text: string; failed: boolean } | null>;
  aborted(): boolean;
  pace?: AgentReplayPace;
}

export async function playTape(tape: AgentTape, player: TapePlayer): Promise<void> {
  const pace = player.pace ?? AGENT_PACE;
  const ids = new IdMap();
  ids.learnPrompt(tape.prompt, player.prompt);
  const wait = (ms: number | undefined) => (ms && ms > 0 ? new Promise(resolve => setTimeout(resolve, ms)) : null);
  await wait(pace.firstMs);
  for (const line of tape.lines) {
    if (player.aborted()) throw new Error("cancelled");
    if (line.type === "text") await paced(ids.text(line.text), pace.text, piece => player.say(piece));
    else if (line.type === "start") {
      await player.start(line.tool, line.useId);
      if (pace.toolMs > 0) await new Promise(resolve => setTimeout(resolve, pace.toolMs));
    } else {
      const done = await player.call(line.tool, ids.value(line.args), line.useId);
      if (!done) throw new ReplayDiverged(line.tool, "tool is not registered");
      if (done.failed !== line.failed) throw new ReplayDiverged(line.tool, done.failed ? "succeeded when recorded, failed now" : "failed when recorded, succeeded now");
      // 이 도구가 새로 만든 것(초안 · 제작 · 약속)의 id를 뒤의 호출이 쓴다.
      ids.learnReply(line.tool, line.reply, done.text);
      await wait(pace.afterToolMs);
    }
  }
}
