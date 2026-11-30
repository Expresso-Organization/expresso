import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import Anthropic from "@anthropic-ai/sdk";
import type { SDKMessage, SDKUserMessage } from "@anthropic-ai/claude-agent-sdk";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { describe, it, vi } from "vitest";

/**
 * AI 대화 한 턴이 어디서 시간을 쓰는가 — Agent SDK와 Messages API를 같은 입력으로 잰다.
 *
 * 세 갈래를 번갈아 돈다.
 * - `sdk`: 지금 운영 경로. `ClaudeAgentRuntime.run()`을 그대로 부른다. 메시지마다 CLI 프로세스를 새로 띄운다.
 * - `sdk-warm`: 같은 옵션으로 프로세스를 살려 둔 세션(streaming input). 첫 메시지 뒤의 턴만 따로 본다.
 * - `api`: 같은 시스템 프롬프트 · 같은 도구 정의(실제 MCP 서버의 `listTools`)로 Messages API를 직접 부르는 도구 루프.
 *
 * 돈이 드는 호출이라 기본 실행과 `pnpm test:load`에서 빠진다. 켜는 법:
 *
 *     EXPRESSO_LOAD_TEST=1 EXPRESSO_AGENT_BENCH=1 ANTHROPIC_API_KEY=... npx vitest run test/load/agent-latency.test.ts
 *
 * 키가 없으면 `sdk` · `sdk-warm`만 로그인된 Claude Code 구독으로 돈다(`api`는 건너뛴다).
 * `AGENT_BENCH_RUNS`(기본 5)는 갈래마다 데운 뒤 잴 횟수, `AGENT_BENCH_OUT`은 원자료 JSON을 쓸 경로다.
 */

const enabled = process.env.EXPRESSO_AGENT_BENCH === "1";
const apiKey = process.env.ANTHROPIC_API_KEY || undefined;
const RUNS = Number(process.env.AGENT_BENCH_RUNS ?? 5);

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

const SCENARIOS = [
  { key: "short", label: "짧은 답", text: "안녕하세요. 오늘 처음 써 보는데, 여기서 뭘 할 수 있어요? 짧게 알려 주세요." },
  { key: "tool", label: "도구 한 번", text: "내 커리어 기록 목록 좀 보여 줘." },
] as const;
type Scenario = typeof SCENARIOS[number];

/** 도구 처리기가 부르는 서비스. 시간을 쓰지 않게 바로 돌려준다(도구 왕복은 모델 쪽 시간만 남긴다). */
function stubInput(text: string): AgentInput {
  const none = async () => { throw new Error("bench stub"); };
  const records = [
    { id: "00000000-0000-4000-8000-000000000101", title: "결제 배치 개선", category: "프로젝트", status: "draft", updatedAt: "2026-11-20T00:00:00.000Z" },
    { id: "00000000-0000-4000-8000-000000000102", title: "검색 서비스 인턴", category: "경력", status: "draft", updatedAt: "2026-11-10T00:00:00.000Z" },
    { id: "00000000-0000-4000-8000-000000000103", title: "데이터 분석 공모전", category: "활동", status: "draft", updatedAt: "2026-10-02T00:00:00.000Z" },
  ];
  return {
    userId: "00000000-0000-4000-8000-0000000000aa",
    ...(apiKey ? { apiKey } : {}),
    messages: [{ id: crypto.randomUUID(), role: "user", text, tools: [], createdAt: new Date().toISOString() }],
    context: [],
    signal: new AbortController().signal,
    emit: async () => undefined,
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
  arm: "sdk" | "sdk-warm" | "sdk-prewarm" | "api";
  scenario: Scenario["key"];
  /** 0이면 데우기 전(첫 호출). */
  round: number;
  /** 아래 시각은 모두 시작부터의 ms. */
  init?: number;
  firstEvent?: number;
  firstThinking?: number;
  firstVisible?: number;
  firstText?: number;
  total: number;
  model?: string;
  apiKeySource?: string;
  durationApiMs?: number;
  calls: number;
  tools: string[];
  outputTokens: number;
  inputTokens: number;
  cacheRead: number;
  cacheWrite: number;
  costUsd?: number;
  error?: string;
}

const results: Sample[] = [];
let resolvedModel: string | undefined;
const since = (t0: number) => Math.round(performance.now() - t0);

/** SDK 메시지 하나를 시료에 적는다. `sdk` · `sdk-warm`이 같이 쓴다. */
function record(sample: Sample, t0: number, message: SDKMessage) {
  if (message.type === "system" && message.subtype === "init") {
    sample.init ??= since(t0); sample.model = message.model; sample.apiKeySource = message.apiKeySource;
  }
  if (message.type === "stream_event") {
    const event = message.event;
    if (event.type === "message_start") { sample.firstEvent ??= since(t0); sample.calls += 1; }
    if (event.type === "content_block_start" && event.content_block.type === "thinking") sample.firstThinking ??= since(t0);
    if (event.type === "content_block_start" && event.content_block.type === "tool_use") { sample.firstVisible ??= since(t0); sample.tools.push(event.content_block.name.replace("mcp__expresso__", "")); }
    if (event.type === "content_block_delta" && event.delta.type === "text_delta" && event.delta.text) { sample.firstVisible ??= since(t0); sample.firstText ??= since(t0); }
  }
  if (message.type === "result") {
    sample.total = since(t0);
    sample.durationApiMs = message.duration_api_ms;
    sample.costUsd = message.total_cost_usd;
    for (const usage of Object.values(message.modelUsage ?? {})) {
      sample.outputTokens += usage.outputTokens; sample.inputTokens += usage.inputTokens;
      sample.cacheRead += usage.cacheReadInputTokens; sample.cacheWrite += usage.cacheCreationInputTokens;
    }
    if (message.is_error) sample.error = message.subtype;
  }
}

const blank = (arm: Sample["arm"], scenario: Scenario, round: number): Sample => ({ arm, scenario: scenario.key, round, total: 0, calls: 0, tools: [], outputTokens: 0, inputTokens: 0, cacheRead: 0, cacheWrite: 0 });

/** 운영 경로 그대로 — 런타임이 SDK를 부르고, 메시지마다 CLI가 새로 뜬다. */
async function runSdk(scenario: Scenario, round: number) {
  const sample = blank("sdk", scenario, round);
  const t0 = performance.now();
  sdk.watch = message => record(sample, t0, message);
  try { await new ClaudeAgentRuntime().run(stubInput(scenario.text)); }
  catch (error) { sample.error = String(error); sample.total ||= since(t0); }
  finally { sdk.watch = undefined; }
  resolvedModel ??= sample.model;
  return sample;
}

/** 런타임이 SDK에 넘길 프롬프트와 옵션을 잡는다. 도구 처리기가 걸린 MCP 서버도 여기 들어 있다. */
async function captureRun(text: string) {
  let captured!: { prompt: string; options: Record<string, unknown> };
  sdk.capture = args => { captured = args; };
  try { await new ClaudeAgentRuntime().run(stubInput(text)); } finally { sdk.capture = undefined; }
  return captured;
}

async function connect(server: McpServer) {
  const [serverSide, clientSide] = InMemoryTransport.createLinkedPair();
  await server.connect(serverSide);
  const client = new Client({ name: "agent-latency-bench", version: "1.0.0" });
  await client.connect(clientSide);
  return client;
}

/** 같은 시스템 프롬프트 · 같은 도구 정의 · 같은 사용자 메시지로 Messages API를 부른다. 도구는 실제 MCP 서버가 처리한다. */
async function runApi(anthropic: Anthropic, scenario: Scenario, round: number) {
  const sample = blank("api", scenario, round);
  const captured = await captureRun(scenario.text);
  const options = captured.options as { systemPrompt: string; mcpServers: { expresso: { instance: McpServer } } };
  const client = await connect(options.mcpServers.expresso.instance);
  const listed = await client.listTools();
  const tools: Anthropic.Tool[] = listed.tools.map(tool => ({ name: tool.name, description: tool.description ?? "", input_schema: tool.inputSchema as Anthropic.Tool.InputSchema }));
  // CLI는 도구 · 시스템 프롬프트를 캐시한다. 같은 조건으로 맞춘다(도구 → 시스템 순으로 그려지므로 시스템 끝 한 곳이면 둘 다 들어간다).
  const system: Anthropic.TextBlockParam[] = [{ type: "text", text: options.systemPrompt, cache_control: { type: "ephemeral" } }];
  const messages: Anthropic.MessageParam[] = [{ role: "user", content: captured.prompt }];
  const t0 = performance.now();
  try {
    for (let turn = 0; turn < 8; turn++) {
      const stream = anthropic.messages.stream({ model: resolvedModel!, max_tokens: 32_000, system, tools, messages, thinking: { type: "adaptive" } });
      for await (const event of stream) {
        if (event.type === "message_start") { sample.firstEvent ??= since(t0); sample.calls += 1; }
        if (event.type === "content_block_start" && event.content_block.type === "thinking") sample.firstThinking ??= since(t0);
        if (event.type === "content_block_start" && event.content_block.type === "tool_use") { sample.firstVisible ??= since(t0); sample.tools.push(event.content_block.name); }
        if (event.type === "content_block_delta" && event.delta.type === "text_delta" && event.delta.text) { sample.firstVisible ??= since(t0); sample.firstText ??= since(t0); }
      }
      const message = await stream.finalMessage();
      sample.outputTokens += message.usage.output_tokens; sample.inputTokens += message.usage.input_tokens;
      sample.cacheRead += message.usage.cache_read_input_tokens ?? 0; sample.cacheWrite += message.usage.cache_creation_input_tokens ?? 0;
      if (message.stop_reason !== "tool_use") break;
      messages.push({ role: "assistant", content: message.content });
      const uses = message.content.filter((block): block is Anthropic.ToolUseBlock => block.type === "tool_use");
      let stop = false;
      const replies: Anthropic.ToolResultBlockParam[] = [];
      for (const use of uses) {
        const result = await client.callTool({ name: use.name, arguments: use.input as Record<string, unknown> });
        const text = (result.content as { type: string; text?: string }[]).map(part => part.text ?? "").join("\n");
        replies.push({ type: "tool_result", tool_use_id: use.id, content: text, ...(result.isError ? { is_error: true } : {}) });
        // 런타임의 PostToolUse 훅처럼, 질문 부품을 내면 거기서 끝낸다.
        if (!result.isError && (use.name === "ask_choice" || use.name === "ask_form")) stop = true;
      }
      messages.push({ role: "user", content: replies });
      if (stop) break;
    }
  } catch (error) { sample.error = String(error); }
  sample.total = since(t0);
  sample.model = resolvedModel;
  await client.close();
  return sample;
}

/**
 * 프로세스를 살려 둔 SDK 세션.
 * - `sdk-warm`: 한 프로세스에 메시지를 이어 넣는다. 첫 턴(round 0)은 기동을 포함하고, 그 뒤 턴은 데워진 프로세스로 돈다.
 * - `sdk-prewarm`: 프로세스를 띄우고 `waitMs` 동안 기다린 뒤(사용자가 입력하는 시간) 메시지 하나만 넣고 닫는다. 미리 띄운 풀의 한 칸과 같다.
 *   시각은 메시지를 넣은 순간부터 잰다.
 */
async function runSdkWarm(scenario: Scenario, mode: { arm: "sdk-warm" | "sdk-prewarm"; turns: number; waitMs: number; round?: number } = { arm: "sdk-warm", turns: RUNS + 1, waitMs: 0 }) {
  const captured = await captureRun(scenario.text);
  const options = { ...captured.options } as Record<string, unknown>;
  // 런타임은 실행이 끝나면 임시 HOME을 지운다. 세션용으로 새로 만든다.
  const home = apiKey ? await mkdtemp(join(tmpdir(), "expresso-bench-")) : undefined;
  if (home) options["env"] = { ...(options["env"] as object), HOME: home, CLAUDE_CONFIG_DIR: home };
  delete options["hooks"];
  options["abortController"] = new AbortController();
  options["maxTurns"] = 8 * (RUNS + 2);
  options["maxBudgetUsd"] = 5;

  const pending: ((value: IteratorResult<SDKUserMessage>) => void)[] = [];
  const queued: IteratorResult<SDKUserMessage>[] = [];
  const push = (value: IteratorResult<SDKUserMessage>) => { const waiter = pending.shift(); if (waiter) waiter(value); else queued.push(value); };
  const inbox: AsyncIterable<SDKUserMessage> = { [Symbol.asyncIterator]: () => ({ next: () => queued.length ? Promise.resolve(queued.shift()!) : new Promise(resolve => pending.push(resolve)) }) };

  const samples: Sample[] = [];
  // 세션의 결과 메시지는 API 시간 · 비용 · 토큰을 세션 누계로 낸다. 턴마다 앞 턴까지의 누계를 뺀다.
  const spent = { api: 0, cost: 0, out: 0, in: 0, read: 0, write: 0 };
  let t0 = performance.now();
  const stream = sdk.real({ prompt: inbox, options })[Symbol.asyncIterator]();
  if (mode.waitMs) await new Promise(resolve => setTimeout(resolve, mode.waitMs));
  try {
    for (let turn = 0; turn < mode.turns; turn++) {
      const round = mode.round ?? turn;
      const sample = blank(mode.arm, scenario, round);
      if (turn > 0 || mode.waitMs) t0 = performance.now();
      push({ done: false, value: { type: "user", message: { role: "user", content: captured.prompt }, parent_tool_use_id: null } as SDKUserMessage });
      for (;;) {
        const next = await stream.next();
        if (next.done) { sample.error = "stream ended"; break; }
        record(sample, t0, next.value);
        if (next.value.type === "result") break;
      }
      const totals = { api: sample.durationApiMs ?? 0, cost: sample.costUsd ?? 0, out: sample.outputTokens, in: sample.inputTokens, read: sample.cacheRead, write: sample.cacheWrite };
      sample.durationApiMs = totals.api - spent.api; sample.costUsd = totals.cost - spent.cost; sample.outputTokens = totals.out - spent.out;
      sample.inputTokens = totals.in - spent.in; sample.cacheRead = totals.read - spent.read; sample.cacheWrite = totals.write - spent.write;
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
function summarize(rows: Sample[], pick: (sample: Sample) => number | undefined) {
  const values = rows.map(pick).filter((value): value is number => value !== undefined);
  if (!values.length) return "-";
  return `${sec(median(values))} (${sec(Math.min(...values))}–${sec(Math.max(...values))})`;
}

function report() {
  const lines: string[] = [];
  lines.push(`모델 ${resolvedModel ?? "?"} · 인증 ${apiKey ? "API 키" : "구독"} · 데운 뒤 ${RUNS}회, 중앙값(최소–최대) 초`);
  for (const scenario of SCENARIOS) {
    lines.push("", `## ${scenario.label}`);
    lines.push("갈래 | 구분 | 프로세스 준비 | 첫 응답 이벤트 | 첫 출력 | 첫 글자 | 전체 | API 시간 | 호출 수 | 출력 토큰 | 캐시 읽기 | 도구");
    for (const arm of ["sdk", "sdk-prewarm", "sdk-warm", "api"] as const) {
      const rows = results.filter(sample => sample.arm === arm && sample.scenario === scenario.key && !sample.error);
      for (const [label, set] of [["첫 호출", rows.filter(row => row.round === 0)], ["데운 뒤", rows.filter(row => row.round > 0)]] as const) {
        if (!set.length) continue;
        lines.push([arm, label, summarize(set, s => s.init), summarize(set, s => s.firstEvent), summarize(set, s => s.firstVisible), summarize(set, s => s.firstText), summarize(set, s => s.total), summarize(set, s => s.durationApiMs), summarize(set, s => s.calls * 1000), summarize(set, s => s.outputTokens * 1000), summarize(set, s => s.cacheRead * 1000), [...new Set(set.flatMap(s => s.tools))].join(",") || "-"].join(" | "));
      }
    }
  }
  const failed = results.filter(sample => sample.error);
  if (failed.length) lines.push("", `실패 ${failed.length}건: ${failed.map(f => `${f.arm}/${f.scenario}#${f.round} ${f.error}`).join("; ")}`);
  return lines.join("\n");
}

describe.skipIf(!enabled)("AI 대화 응답 지연 — Agent SDK vs Messages API", () => {
  it("같은 입력으로 세 갈래를 번갈아 잰다", async () => {
    // `AGENT_BENCH_ARMS=sdk,sdk-prewarm`처럼 갈래를 고른다. 비우면 전부.
    const arms = new Set((process.env.AGENT_BENCH_ARMS ?? "sdk,sdk-prewarm,sdk-warm,api").split(","));
    const anthropic = apiKey && arms.has("api") ? new Anthropic({ apiKey }) : undefined;
    // 번갈아 돈다 — 한 갈래만 캐시가 데워진 채 몰려 돌지 않게.
    for (let round = 0; round <= RUNS; round++) {
      for (const scenario of SCENARIOS) {
        const viaSdk = await runSdk(scenario, round);
        results.push(viaSdk);
        console.log(`sdk ${scenario.key}#${round} ${sec(viaSdk.total)}s ${viaSdk.error ?? ""}`);
        if (arms.has("sdk-prewarm")) {
          const [prewarmed] = await runSdkWarm(scenario, { arm: "sdk-prewarm", turns: 1, waitMs: 5_000, round });
          if (prewarmed) { results.push(prewarmed); console.log(`sdk-prewarm ${scenario.key}#${round} ${sec(prewarmed.total)}s ${prewarmed.error ?? ""}`); }
        }
        if (anthropic && resolvedModel) {
          const viaApi = await runApi(anthropic, scenario, round);
          results.push(viaApi);
          console.log(`api ${scenario.key}#${round} ${sec(viaApi.total)}s ${viaApi.error ?? ""}`);
        }
      }
    }
    for (const scenario of arms.has("sdk-warm") ? SCENARIOS : []) {
      const warm = await runSdkWarm(scenario);
      results.push(...warm);
      console.log(`sdk-warm ${scenario.key} ${warm.map(sample => sec(sample.total)).join(" ")}`);
    }
    const text = report();
    console.log(`\n${text}`);
    if (process.env.AGENT_BENCH_OUT) await writeFile(process.env.AGENT_BENCH_OUT, JSON.stringify({ report: text, results }, null, 2));
  }, 60 * 60_000);
});
