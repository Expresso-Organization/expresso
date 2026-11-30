import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import Anthropic from "@anthropic-ai/sdk";
import type { SDKMessage, SDKUserMessage } from "@anthropic-ai/claude-agent-sdk";
import { describe, it, vi } from "vitest";

import { CLI_IDENTITY_ENV } from "../../src/platform/ai/claude-code.js";
import type { AiUsageEvent } from "../../src/platform/ai/usage-sink.js";

/**
 * AI 대화 한 턴이 어디서 시간을 쓰는가 — 지금 런타임과 Agent SDK 경로들을 같은 입력으로 번갈아 잰다.
 *
 * - `runtime`: `ClaudeAgentRuntime.run()` 그대로. 키가 있으면 Messages API를 직접 부르고, 없으면 Agent SDK로 돈다.
 * - `sdk`: Agent SDK로 메시지마다 CLI 프로세스를 새로 띄운다(키가 있는 실행의 예전 경로).
 * - `sdk-prewarm`: 프로세스를 미리 띄워 5초 기다린 뒤 메시지 하나를 넣는다(미리 띄운 풀의 한 칸).
 * - `sdk-warm`: 한 프로세스에 메시지를 이어 넣는다(streaming input). 첫 턴 뒤의 턴만 따로 본다.
 * SDK 갈래들은 런타임이 SDK에 넘기는 프롬프트 · 옵션 · MCP 서버를 잡아서 그대로 쓴다.
 *
 * 돈이 드는 호출이라 기본 실행과 `pnpm test:load`에서 빠진다. 켜는 법:
 *
 *     EXPRESSO_LOAD_TEST=1 EXPRESSO_AGENT_BENCH=1 ANTHROPIC_API_KEY=... npx vitest run test/load/agent-latency.test.ts
 *
 * 키가 없으면 모든 갈래가 로그인된 Claude Code 구독으로 돈다. `AGENT_BENCH_ARMS`로 갈래를 고르고(쉼표),
 * `AGENT_BENCH_RUNS`(기본 5)는 데운 뒤 잴 횟수, `AGENT_BENCH_OUT`은 원자료 JSON(답 글 포함)을 쓸 경로다.
 */

const enabled = process.env.EXPRESSO_AGENT_BENCH === "1";
const apiKey = process.env.ANTHROPIC_API_KEY || undefined;
const RUNS = Number(process.env.AGENT_BENCH_RUNS ?? 5);
const ARMS = ["runtime", "sdk", "sdk-prewarm", "sdk-warm"] as const;
type Arm = typeof ARMS[number];

const sdk = vi.hoisted(() => ({
  real: undefined as unknown as (args: { prompt: unknown; options: Record<string, unknown> }) => AsyncIterable<SDKMessage>,
  /** 켜 두면 SDK를 부르지 않고 런타임이 만든 인자만 잡는다. */
  capture: undefined as undefined | ((args: { prompt: string; options: Record<string, unknown> }) => void),
  /** 켜 두면 실제 SDK 스트림을 지나가며 시각을 찍는다. */
  watch: undefined as undefined | ((message: SDKMessage) => void),
}));
vi.mock("@anthropic-ai/claude-agent-sdk", async importOriginal => {
  const actual = await importOriginal<typeof import("@anthropic-ai/claude-agent-sdk")>();
  sdk.real = actual.query as never;
  return {
    ...actual,
    query: (args: { prompt: string; options: Record<string, unknown> }) => {
      if (sdk.capture) {
        sdk.capture(args);
        return (async function* () { yield { type: "result", subtype: "success", is_error: false }; })();
      }
      const stream = actual.query(args as never);
      return (async function* () { for await (const message of stream) { sdk.watch?.(message); yield message; } })();
    },
  };
});

const { ClaudeAgentRuntime } = await import("../../src/platform/agent/runtime.js");
type AgentInput = import("../../src/platform/agent/runtime.js").AgentInput;
type AgentEvent = import("../../src/platform/agent/runtime.js").AgentEvent;

const SCENARIOS = [
  { key: "short", label: "짧은 답", text: "안녕하세요. 오늘 처음 써 보는데, 여기서 뭘 할 수 있어요? 짧게 알려 주세요." },
  { key: "tool", label: "도구 한 번", text: "내 커리어 기록 목록 좀 보여 줘." },
] as const;
type Scenario = typeof SCENARIOS[number];

/** 도구 처리기가 부르는 서비스. 시간을 쓰지 않게 바로 돌려준다(도구 왕복은 모델 쪽 시간만 남긴다). 키는 싣지 않는다 — 서버 키로 돈다. */
function stubInput(text: string, emit: AgentInput["emit"] = async () => undefined): AgentInput {
  const none = async () => { throw new Error("bench stub"); };
  const records = [
    { id: "00000000-0000-4000-8000-000000000101", title: "결제 배치 개선", category: "프로젝트", status: "draft", updatedAt: "2026-11-20T00:00:00.000Z" },
    { id: "00000000-0000-4000-8000-000000000102", title: "검색 서비스 인턴", category: "경력", status: "draft", updatedAt: "2026-11-10T00:00:00.000Z" },
    { id: "00000000-0000-4000-8000-000000000103", title: "데이터 분석 공모전", category: "활동", status: "draft", updatedAt: "2026-10-02T00:00:00.000Z" },
  ];
  return {
    userId: "00000000-0000-4000-8000-0000000000aa",
    messages: [{ id: crypto.randomUUID(), role: "user", text, tools: [], createdAt: new Date().toISOString() }],
    context: [],
    signal: new AbortController().signal,
    emit,
    propose: none as never,
    records: { list: async () => ({ categories: [{ id: "c1", name: "프로젝트" }, { id: "c2", name: "경력" }, { id: "c3", name: "활동" }], records }), read: async () => [] },
    review: none as never, saveRecord: none as never, appendToRecord: none as never, readLink: none as never,
    recordCategories: [], askForm: none as never, jobGoal: null, goalDraft: none as never, gapReview: none as never,
    planDraft: none as never, replanDraft: none as never, readPlan: async () => null, brews: [],
    startBrew: none as never, startFreeBrew: none as never, importPosting: none as never, saveInterviewAnswer: none as never,
    readRepository: none as never, attachWorkMaterials: none as never, proposeDesign: none as never, reviseDesign: none as never,
    page: { read: none as never, edit: none as never }, askChoice: none as never, memory: null, updateMemory: none as never,
    makeCommitment: none as never, searchJobs: none as never, searchActivities: none as never, goalDemand: none as never,
    recordDiagnosis: none as never, updateCommitment: none as never,
    ...({ portfolioNow: async () => null, suggestPortfolio: none } as object),
  } as AgentInput;
}

interface Sample {
  arm: Arm;
  scenario: Scenario["key"];
  /** 0이면 데우기 전(첫 호출). */
  round: number;
  /** 아래 시각은 모두 시작부터의 ms. `init`은 SDK 갈래의 CLI 준비 완료. */
  init?: number;
  firstEvent?: number;
  firstVisible?: number;
  firstText?: number;
  total: number;
  model?: string;
  calls: number;
  tools: string[];
  outputTokens: number;
  inputTokens: number;
  cacheRead: number;
  cacheWrite: number;
  /** 화면에 나간 답의 글. 두 경로의 답을 나란히 읽어 질이 같은지 본다. */
  text: string;
  error?: string;
}

const results: Sample[] = [];
const since = (t0: number) => Math.round(performance.now() - t0);
const blank = (arm: Arm, scenario: Scenario, round: number): Sample => ({ arm, scenario: scenario.key, round, total: 0, calls: 0, tools: [], outputTokens: 0, inputTokens: 0, cacheRead: 0, cacheWrite: 0, text: "" });

/** SDK 메시지 하나를 시료에 적는다. `timingOnly`면 시각만 적는다(런타임 갈래는 글 · 도구 · 토큰을 화면 이벤트와 사용량 기록에서 받는다). */
function record(sample: Sample, t0: number, message: SDKMessage, timingOnly = false) {
  if (message.type === "system" && message.subtype === "init") { sample.init ??= since(t0); sample.model = message.model; }
  if (message.type === "stream_event") {
    const event = message.event;
    if (event.type === "message_start") { sample.firstEvent ??= since(t0); sample.calls += 1; }
    if (timingOnly) return;
    if (event.type === "content_block_start" && event.content_block.type === "tool_use") { sample.firstVisible ??= since(t0); sample.tools.push(event.content_block.name.replace("mcp__expresso__", "")); }
    if (event.type === "content_block_delta" && event.delta.type === "text_delta" && event.delta.text) { sample.firstVisible ??= since(t0); sample.firstText ??= since(t0); sample.text += event.delta.text; }
  }
  if (message.type === "result" && !timingOnly) {
    sample.total = since(t0);
    for (const usage of Object.values(message.modelUsage ?? {})) {
      sample.outputTokens += usage.outputTokens; sample.inputTokens += usage.inputTokens;
      sample.cacheRead += usage.cacheReadInputTokens; sample.cacheWrite += usage.cacheCreationInputTokens;
    }
    if (message.is_error) sample.error = message.subtype;
  }
}

/** 지금 런타임 그대로. 키가 있으면 서버 키로 Messages API를 부른다. 시각은 화면 이벤트(`emit`)와 API 스트림 이벤트로 잰다. */
async function runRuntime(scenario: Scenario, round: number) {
  const sample = blank("runtime", scenario, round);
  let t0 = performance.now();
  const sink = { record: async (event: AiUsageEvent) => {
    sample.model = event.model; sample.inputTokens += event.inputTokens; sample.outputTokens += event.outputTokens;
    sample.cacheRead += event.cacheReadTokens; sample.cacheWrite += event.cacheCreationTokens;
  } };
  const client = (key: string) => {
    const anthropic = new Anthropic({ apiKey: key });
    const stream = anthropic.messages.stream.bind(anthropic.messages);
    anthropic.messages.stream = ((params: never, options: never) => {
      const running = stream(params, options);
      running.on("streamEvent", event => { if (event.type === "message_start") { sample.firstEvent ??= since(t0); sample.calls += 1; } });
      return running;
    }) as typeof anthropic.messages.stream;
    return anthropic;
  };
  const emit = async (event: AgentEvent) => {
    sample.firstVisible ??= since(t0);
    if (event.type === "text") { sample.firstText ??= since(t0); sample.text += event.text; }
    else if (event.tool.status === "running") sample.tools.push(event.tool.name);
  };
  sdk.watch = message => record(sample, t0, message, true);
  t0 = performance.now();
  try { await new ClaudeAgentRuntime(undefined, sink, apiKey ? { apiKey, client } : {}).run(stubInput(scenario.text, emit)); }
  catch (error) { sample.error = String(error); }
  finally { sdk.watch = undefined; }
  sample.total = since(t0);
  return sample;
}

/** 런타임이 SDK에 넘길 프롬프트와 옵션을 잡는다. 키 없이 돌려 SDK 경로를 타게 한다. 도구 처리기가 걸린 MCP 서버도 여기 들어 있다. */
async function captureRun(text: string) {
  let captured!: { prompt: string; options: Record<string, unknown> };
  sdk.capture = args => { captured = args; };
  try { await new ClaudeAgentRuntime().run(stubInput(text)); } finally { sdk.capture = undefined; }
  return captured;
}

/**
 * Agent SDK로 돈다.
 * - `sdk`: 띄우자마자 메시지 하나를 넣고 닫는다. 시각은 `query()`를 부르기 직전부터 잰다.
 * - `sdk-prewarm`: 띄우고 `waitMs` 기다린 뒤 메시지 하나를 넣는다. 시각은 메시지를 넣은 순간부터 잰다.
 * - `sdk-warm`: 한 프로세스에 메시지를 `turns`번 이어 넣는다. 첫 턴(round 0)은 기동을 포함한다.
 */
async function runViaSdk(scenario: Scenario, mode: { arm: "sdk" | "sdk-prewarm" | "sdk-warm"; turns: number; waitMs: number; round?: number }) {
  const captured = await captureRun(scenario.text);
  const options = { ...captured.options } as Record<string, unknown>;
  // 키가 있으면 예전 런타임의 개인 키 경로처럼 격리한 HOME에서 키로 돈다.
  const home = apiKey ? await mkdtemp(join(tmpdir(), "expresso-bench-")) : undefined;
  if (home) options["env"] = { PATH: process.env.PATH, HOME: home, CLAUDE_CONFIG_DIR: home, ANTHROPIC_API_KEY: apiKey, ...CLI_IDENTITY_ENV };
  if (mode.arm === "sdk-warm") delete options["hooks"];
  options["abortController"] = new AbortController();
  options["maxTurns"] = 8 * (mode.turns + 1);

  const pending: ((value: IteratorResult<SDKUserMessage>) => void)[] = [];
  const queued: IteratorResult<SDKUserMessage>[] = [];
  const push = (value: IteratorResult<SDKUserMessage>) => { const waiter = pending.shift(); if (waiter) waiter(value); else queued.push(value); };
  const inbox: AsyncIterable<SDKUserMessage> = { [Symbol.asyncIterator]: () => ({ next: () => queued.length ? Promise.resolve(queued.shift()!) : new Promise(resolve => pending.push(resolve)) }) };

  const samples: Sample[] = [];
  // 세션의 결과 메시지는 토큰을 세션 누계로 낸다. 턴마다 앞 턴까지의 누계를 뺀다.
  const spent = { out: 0, in: 0, read: 0, write: 0 };
  let t0 = performance.now();
  const stream = sdk.real({ prompt: inbox, options })[Symbol.asyncIterator]();
  if (mode.waitMs) await new Promise(resolve => setTimeout(resolve, mode.waitMs));
  try {
    for (let turn = 0; turn < mode.turns; turn++) {
      const sample = blank(mode.arm, scenario, mode.round ?? turn);
      if (turn > 0 || mode.waitMs) t0 = performance.now();
      push({ done: false, value: { type: "user", message: { role: "user", content: captured.prompt }, parent_tool_use_id: null } as SDKUserMessage });
      for (;;) {
        const next = await stream.next();
        if (next.done) { sample.error ??= "stream ended"; break; }
        record(sample, t0, next.value);
        if (next.value.type === "result") break;
      }
      const totals = { out: sample.outputTokens, in: sample.inputTokens, read: sample.cacheRead, write: sample.cacheWrite };
      sample.outputTokens -= spent.out; sample.inputTokens -= spent.in; sample.cacheRead -= spent.read; sample.cacheWrite -= spent.write;
      Object.assign(spent, totals);
      samples.push(sample);
      if (sample.error) break;
    }
  } finally {
    push({ done: true, value: undefined });
    await stream.return?.();
    if (home) await rm(home, { recursive: true, force: true });
  }
  return samples;
}

const median = (values: number[]) => { const sorted = [...values].sort((a, b) => a - b); const mid = Math.floor(sorted.length / 2); return sorted.length % 2 ? sorted[mid]! : Math.round((sorted[mid - 1]! + sorted[mid]!) / 2); };
const sec = (ms: number | undefined) => ms === undefined ? "-" : (ms / 1000).toFixed(1);
function summarize(rows: Sample[], pick: (sample: Sample) => number | undefined, format: (value: number) => string = sec) {
  const values = rows.map(pick).filter((value): value is number => value !== undefined);
  if (!values.length) return "-";
  return `${format(median(values))} (${format(Math.min(...values))}–${format(Math.max(...values))})`;
}

function report(arms: Set<string>) {
  const lines: string[] = [];
  const model = results.find(sample => sample.model)?.model ?? "?";
  lines.push(`모델 ${model} · 인증 ${apiKey ? "API 키" : "구독"} · 데운 뒤 ${RUNS}회, 중앙값(최소–최대) 초`);
  for (const scenario of SCENARIOS) {
    lines.push("", `## ${scenario.label}`);
    lines.push("갈래 | 구분 | CLI 준비 | 첫 응답 이벤트 | 첫 출력 | 첫 글자 | 전체 | 호출 수 | 출력 토큰 | 캐시 읽기 | 도구");
    for (const arm of ARMS.filter(arm => arms.has(arm))) {
      const rows = results.filter(sample => sample.arm === arm && sample.scenario === scenario.key && !sample.error);
      for (const [label, set] of [["첫 호출", rows.filter(row => row.round === 0)], ["데운 뒤", rows.filter(row => row.round > 0)]] as const) {
        if (!set.length) continue;
        const count = (value: number) => String(value);
        lines.push([arm, label, summarize(set, s => s.init), summarize(set, s => s.firstEvent), summarize(set, s => s.firstVisible), summarize(set, s => s.firstText), summarize(set, s => s.total), summarize(set, s => s.calls, count), summarize(set, s => s.outputTokens, count), summarize(set, s => s.cacheRead, count), [...new Set(set.flatMap(s => s.tools))].join(",") || "-"].join(" | "));
      }
    }
  }
  const failed = results.filter(sample => sample.error);
  if (failed.length) lines.push("", `실패 ${failed.length}건: ${failed.map(f => `${f.arm}/${f.scenario}#${f.round} ${f.error}`).join("; ")}`);
  return lines.join("\n");
}

describe.skipIf(!enabled)("AI 대화 응답 지연", () => {
  it("같은 입력으로 갈래를 번갈아 잰다", async () => {
    const arms = new Set((process.env.AGENT_BENCH_ARMS ?? ARMS.join(",")).split(","));
    const log = (sample: Sample | undefined) => { if (sample) { results.push(sample); console.log(`${sample.arm} ${sample.scenario}#${sample.round} ${sec(sample.firstText)}s / ${sec(sample.total)}s ${sample.error ?? ""}`); } };
    // 번갈아 돈다 — 한 갈래만 캐시가 데워진 채 몰려 돌지 않게.
    for (let round = 0; round <= RUNS; round++) {
      for (const scenario of SCENARIOS) {
        if (arms.has("runtime")) log(await runRuntime(scenario, round));
        if (arms.has("sdk")) log((await runViaSdk(scenario, { arm: "sdk", turns: 1, waitMs: 0, round }))[0]);
        if (arms.has("sdk-prewarm")) log((await runViaSdk(scenario, { arm: "sdk-prewarm", turns: 1, waitMs: 5_000, round }))[0]);
      }
    }
    for (const scenario of arms.has("sdk-warm") ? SCENARIOS : []) {
      for (const sample of await runViaSdk(scenario, { arm: "sdk-warm", turns: RUNS + 1, waitMs: 0 })) log(sample);
    }
    const text = report(arms);
    console.log(`\n${text}`);
    if (process.env.AGENT_BENCH_OUT) await writeFile(process.env.AGENT_BENCH_OUT, JSON.stringify({ report: text, results }, null, 2));
  }, 60 * 60_000);
});
