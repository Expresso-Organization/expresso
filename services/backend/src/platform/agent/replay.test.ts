import { describe, expect, it } from "vitest";
import { agentReplayKey, IdMap, playTape, ReplayDiverged, TapeRecorder, type AgentTape } from "./replay.js";

const USER = "00000000-0000-4000-8000-0000000000aa";
const NO_WAIT = { text: { chunk: 4, stepMs: 0, maxMs: 0 }, toolMs: 0 };
const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

describe("에이전트 대화 재생 키", () => {
  const messages = [{ role: "user", text: "데이터 분석가로 일하고 싶어요" }, { role: "assistant", text: "목표를 정리했습니다." }, { role: "user", text: " 판교 쪽이면 좋겠어요 " }];
  it("사용자가 보낸 말의 순서가 같으면 같은 키다. 답변의 글과 앞뒤 공백은 보지 않는다", () => {
    const other = [{ role: "user", text: "데이터 분석가로 일하고 싶어요" }, { role: "assistant", text: "다르게 쓴 답변" }, { role: "user", text: "판교 쪽이면 좋겠어요" }];
    expect(agentReplayKey({ userId: USER, messages })).toBe(agentReplayKey({ userId: USER, messages: other }));
  });
  it("말 · 순서 · 계정 · 모델 등급 · 서버 계기가 다르면 다른 키다. 고르지 않은 등급은 기본 등급과 같다", () => {
    const key = agentReplayKey({ userId: USER, messages });
    expect(agentReplayKey({ userId: USER, messages: messages.slice(0, 1) })).not.toBe(key);
    expect(agentReplayKey({ userId: USER, messages: [messages[2]!, messages[0]!] })).not.toBe(key);
    expect(agentReplayKey({ userId: id(9), messages })).not.toBe(key);
    expect(agentReplayKey({ userId: USER, messages, event: { kind: "brew_analysis_done", title: "공고" } })).not.toBe(key);
    expect(agentReplayKey({ userId: USER, model: "opus", messages })).not.toBe(key);
    expect(agentReplayKey({ userId: USER, model: "sonnet", messages })).toBe(key);
    const selected = (key: string) => [{ role: "user", text: "여기를 더 짧게", selection: { portfolioId: id(3), key } }];
    expect(agentReplayKey({ userId: USER, messages: selected("hero.title") })).not.toBe(agentReplayKey({ userId: USER, messages: selected("about.body") }));
  });
});

describe("녹화 때의 id를 지금의 id로", () => {
  it("이 대화에서 새로 생긴 id만 바꾼다. 지금 자료에 그대로 있는 id와 id가 아닌 글은 두고, 바꾼 id는 글 안에서도 바꾼다", () => {
    const ids = new IdMap();
    const recorded = JSON.stringify({ conversation: [{ id: id(1), text: "어제" }], brews: [{ brewId: id(7) }, { brewId: id(8) }] });
    const current = JSON.stringify({ conversation: [{ id: id(2), text: "오늘" }], brews: [{ brewId: id(8) }, { brewId: id(7) }] });
    ids.learnPrompt(recorded, current);
    expect(ids.size).toBe(1);
    expect(ids.value({ sources: [{ messageId: id(1) }], brewId: id(7) })).toEqual({ sources: [{ messageId: id(2) }], brewId: id(7) });
    expect(ids.text(`/brews/${id(1)}`)).toBe(`/brews/${id(2)}`);
  });
  it("검색 결과처럼 이미 있는 것을 늘어놓은 목록은 자리로 맞추지 않는다 — 공고가 새로 들어와 순서가 밀려도 녹화 때 고른 공고를 그대로 연다", () => {
    const ids = new IdMap();
    // 프롬프트: 앞 턴의 검색 결과와 검색 상태, 기억. 지금은 새 공고 id(30)가 맨 앞에 들어왔다.
    const prompt = (list: number[]) => JSON.stringify({ conversation: [{ role: "assistant", text: "찾았습니다.", tools: [{ name: "공고 찾기", list: list.map(n => ({ kind: "job", id: id(n) })) }] }], searchState: { results: list.map(n => id(n)) }, memory: { recentConversations: [{ id: id(list[0]!) }] } });
    ids.learnPrompt(prompt([10, 11, 12]), prompt([30, 11, 12]));
    // 도구 응답: 같은 검색을 지금 다시 돌린 결과.
    ids.learnReply("search_jobs", JSON.stringify({ items: [{ id: id(10) }, { id: id(11) }] }), JSON.stringify({ items: [{ id: id(30) }, { id: id(10) }] }));
    ids.learnReply("list_career_records", JSON.stringify([{ id: id(40) }]), JSON.stringify([{ id: id(41) }]));
    expect(ids.size).toBe(0);
    expect(ids.value({ jobPostingId: id(10) })).toEqual({ jobPostingId: id(10) });
  });
  it("무언가를 만드는 도구의 응답에서는 새 id를 배운다. JSON이 아닌 응답은 건너뛴다", () => {
    const ids = new IdMap();
    ids.learnReply("start_portfolio", JSON.stringify({ started: true, brewId: id(5) }), JSON.stringify({ started: true, brewId: id(6) }));
    ids.learnReply("make_commitment", "저장하지 않았습니다.", "저장하지 않았습니다.");
    expect(ids.size).toBe(1);
    expect(ids.value({ brewId: id(5) })).toEqual({ brewId: id(6) });
  });
});

describe("테이프", () => {
  it("이어진 글은 한 줄로 모으고, 처리기에 닿지 못한 도구 시작은 남기지 않는다", () => {
    const tape = new TapeRecorder();
    tape.text("기록을 "); tape.text("찾겠습니다.");
    tape.start("search_jobs", "toolu_bad");
    tape.start("search_jobs", "toolu_1");
    tape.call("search_jobs", "toolu_1", { text: "데이터" }, { content: [{ text: "{\"total\":3}" }] });
    tape.text("세 건을 찾았습니다.");
    expect(tape.finish("{}").lines).toEqual([
      { type: "text", text: "기록을 찾겠습니다." },
      { type: "start", tool: "search_jobs", useId: "toolu_1" },
      { type: "call", tool: "search_jobs", useId: "toolu_1", args: { text: "데이터" }, reply: "{\"total\":3}", failed: false },
      { type: "text", text: "세 건을 찾았습니다." },
    ]);
  });

  const tape: AgentTape = { version: 1, recordedAt: "2026-11-30T00:00:00.000Z", prompt: JSON.stringify({ conversation: [{ id: id(1) }] }), lines: [
    { type: "text", text: "약속으로 적어 두겠습니다." },
    { type: "start", tool: "make_commitment", useId: "toolu_1" },
    { type: "call", tool: "make_commitment", useId: "toolu_1", args: { title: "이력서 고치기", source: id(1) }, reply: JSON.stringify({ saved: true, commitmentId: id(5) }), failed: false },
    { type: "start", tool: "update_commitment", useId: "toolu_2" },
    { type: "call", tool: "update_commitment", useId: "toolu_2", args: { commitmentId: id(5), status: "done" }, reply: JSON.stringify({ saved: true }), failed: false },
    { type: "text", text: "적어 두었습니다." },
  ] };
  const player = (call: (tool: string, args: unknown) => { text: string; failed: boolean } | null) => {
    const log: unknown[] = []; let said = "";
    return { log, said: () => said, player: { prompt: JSON.stringify({ conversation: [{ id: id(2) }] }), pace: NO_WAIT, aborted: () => false,
      say: async (text: string) => { said += text; }, start: async (tool: string, useId: string) => { log.push(["start", tool, useId]); },
      call: async (tool: string, args: unknown, useId: string | null) => { log.push(["call", tool, args, useId]); return call(tool, args); } } };
  };

  it("말과 도구를 녹화한 순서대로 다시 진행하고, 새로 생긴 id를 뒤의 호출에 넣는다", async () => {
    const run = player(tool => ({ text: JSON.stringify(tool === "make_commitment" ? { saved: true, commitmentId: id(6) } : { saved: true }), failed: false }));
    await playTape(tape, run.player);
    expect(run.said()).toBe("약속으로 적어 두겠습니다.적어 두었습니다.");
    expect(run.log).toEqual([
      ["start", "make_commitment", "toolu_1"],
      // 프롬프트에서 달라진 메시지 id.
      ["call", "make_commitment", { title: "이력서 고치기", source: id(2) }, "toolu_1"],
      ["start", "update_commitment", "toolu_2"],
      // 앞의 도구가 이번에 새로 만든 약속 id.
      ["call", "update_commitment", { commitmentId: id(6), status: "done" }, "toolu_2"],
    ]);
  });
  it("녹화 때 성공한 도구가 지금 실패하면 멈춘다. 뒤의 말을 내보내지 않는다", async () => {
    const run = player(() => ({ text: "약속을 저장하지 않았습니다.", failed: true }));
    await expect(playTape(tape, run.player)).rejects.toBeInstanceOf(ReplayDiverged);
    expect(run.said()).toBe("약속으로 적어 두겠습니다.");
  });
  it("등록되지 않은 도구를 만나면 멈춘다", async () => {
    await expect(playTape(tape, player(() => null).player)).rejects.toBeInstanceOf(ReplayDiverged);
  });
  it("취소된 실행은 이어 가지 않는다", async () => {
    const run = player(() => ({ text: "{}", failed: false }));
    await expect(playTape(tape, { ...run.player, aborted: () => true })).rejects.toThrow("cancelled");
    expect(run.said()).toBe("");
  });
});
