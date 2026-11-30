import { describe, expect, it, vi } from "vitest";
import { z } from "zod";
import type { AiCallOptions, AiCallSpec, AiClient, AiResult } from "./client.js";
import type { MongoContext } from "../mongodb.js";
import { createReplayDeps, EmailReplayGate, MemoryReplayStore, ReplayingAiClient, paced, type ReplayGate, type ReplayMode } from "./replay.js";

const DEMO = "00000000-0000-4000-8000-0000000000aa";
const OTHER = "00000000-0000-4000-8000-0000000000bb";
const gate: ReplayGate = { allows: async userId => userId === DEMO };
const Schema = z.strictObject({ title: z.string() });
const spec = (prompt = "공고 원문"): AiCallSpec => ({ contract: "job_analysis", system: "요건을 추출합니다.", prompt, promptVersion: 1 });
const usage = { model: "claude-test", inputTokens: 10, outputTokens: 20, cacheReadTokens: 0, cacheCreationTokens: 0, costUsd: 0.01, durationMs: 9_000 };
const NO_WAIT = { chunk: 4, stepMs: 0, maxMs: 0 };

function setup(mode: ReplayMode, store = new MemoryReplayStore()) {
  let count = 0;
  const complete = vi.fn(async (_spec: AiCallSpec, _schema: z.ZodType, _options?: AiCallOptions) => ({ data: { title: `결과 ${count += 1}` }, usage }) as AiResult<never>);
  const inner: AiClient = { complete: complete as AiClient["complete"], streams: true };
  return { client: new ReplayingAiClient(inner, store, gate, mode, NO_WAIT), complete, store };
}

describe("같은 입력의 구조화 호출 재생", () => {
  it("replay: 같은 호출은 모델을 다시 부르지 않고 저장한 결과를 돌려준다", async () => {
    const { client, complete } = setup("replay");
    const first = await client.complete(spec(), Schema, { userId: DEMO });
    const second = await client.complete(spec(), Schema, { userId: DEMO });
    expect(complete).toHaveBeenCalledTimes(1);
    expect(second.data).toEqual(first.data);
    // 모델을 부르지 않았으므로 토큰과 비용은 0이다.
    expect(second.usage).toMatchObject({ model: "claude-test", inputTokens: 0, outputTokens: 0, costUsd: 0 });
  });
  it("replay: 입력이 다르면 모델을 부른다", async () => {
    const { client, complete } = setup("replay");
    await client.complete(spec("공고 A"), Schema, { userId: DEMO });
    await client.complete(spec("공고 B"), Schema, { userId: DEMO });
    expect(complete).toHaveBeenCalledTimes(2);
  });
  it("목록에 없는 계정과 계정을 모르는 호출은 저장하지도 재생하지도 않는다", async () => {
    const { client, complete, store } = setup("replay");
    await client.complete(spec(), Schema, { userId: OTHER });
    await client.complete(spec(), Schema, { userId: OTHER });
    await client.complete(spec(), Schema);
    expect(complete).toHaveBeenCalledTimes(3);
    expect(store.rows.size).toBe(0);
  });
  it("저장본은 계정마다 따로다", async () => {
    const open: ReplayGate = { allows: async () => true };
    const store = new MemoryReplayStore();
    const complete = vi.fn(async () => ({ data: { title: "결과" }, usage }));
    const client = new ReplayingAiClient({ complete: complete as unknown as AiClient["complete"] }, store, open, "replay", NO_WAIT);
    await client.complete(spec(), Schema, { userId: DEMO });
    await client.complete(spec(), Schema, { userId: OTHER });
    expect(complete).toHaveBeenCalledTimes(2);
  });
  it("record: 항상 모델을 부르고 저장본을 덮어쓴다", async () => {
    const store = new MemoryReplayStore();
    const recording = setup("record", store);
    await recording.client.complete(spec(), Schema, { userId: DEMO });
    await recording.client.complete(spec(), Schema, { userId: DEMO });
    expect(recording.complete).toHaveBeenCalledTimes(2);
    const replaying = setup("replay", store);
    const result = await replaying.client.complete(spec(), Schema, { userId: DEMO });
    expect(replaying.complete).not.toHaveBeenCalled();
    expect(result.data).toEqual({ title: "결과 2" });
  });
  it("재생은 결과를 조각내 흘리고 초안을 알린다", async () => {
    const { client } = setup("replay");
    await client.complete(spec(), Schema, { userId: DEMO });
    const pieces: string[] = []; const drafts: unknown[] = [];
    const result = await client.complete(spec(), Schema, { userId: DEMO, onPartial: piece => { pieces.push(piece); }, onDraft: data => { drafts.push(data); } });
    expect(pieces.length).toBeGreaterThan(1);
    expect(pieces.join("")).toBe(JSON.stringify(result.data));
    expect(drafts).toEqual([result.data]);
  });
  it("계약이나 업무 규칙에 맞지 않는 저장본은 쓰지 않고 모델을 부른다", async () => {
    const { client, complete } = setup("replay");
    await client.complete(spec(), Schema, { userId: DEMO });
    await client.complete(spec(), Schema, { userId: DEMO, check: () => [{ path: "title", problem: "원문에 없는 제목" }] });
    expect(complete).toHaveBeenCalledTimes(2);
    // 같은 키라도 스키마의 모양이 다르면 다른 호출이다(`callKey`).
    await client.complete(spec(), z.strictObject({ title: z.string(), note: z.string() }), { userId: DEMO }).catch(() => undefined);
    expect(complete).toHaveBeenCalledTimes(3);
  });
  it("조각은 순서대로 모두 나간다", async () => {
    const pieces: string[] = [];
    await paced("가나다라마바사", { chunk: 3, stepMs: 0, maxMs: 0 }, piece => { pieces.push(piece); });
    expect(pieces).toEqual(["가나다", "라마바", "사"]);
  });
});

describe("재생을 켠 계정", () => {
  const users = new Map([[DEMO, { _id: DEMO, email: "Demo@Example.com" }], [OTHER, { _id: OTHER, email: "other@example.com" }]]);
  const context = (findOne = vi.fn(async (filter: { _id: string }) => users.get(filter._id) ?? null)) => ({ findOne, db: { db: { collection: () => ({ findOne }) } } as unknown as MongoContext });
  it("목록의 이메일인 계정만 통과한다. 대소문자는 가리지 않고 계정마다 한 번만 읽는다", async () => {
    const { db, findOne } = context();
    const gate = new EmailReplayGate(db, [" demo@example.com "]);
    expect(await gate.allows(DEMO)).toBe(true);
    expect(await gate.allows(DEMO)).toBe(true);
    expect(await gate.allows(OTHER)).toBe(false);
    expect(await gate.allows("00000000-0000-4000-8000-0000000000cc")).toBe(false);
    expect(await gate.allows(null)).toBe(false);
    expect(findOne).toHaveBeenCalledTimes(3);
  });
  it("목록이 비었거나 계정을 읽지 못하면 통과시키지 않는다", async () => {
    const empty = context();
    expect(await new EmailReplayGate(empty.db, []).allows(DEMO)).toBe(false);
    expect(empty.findOne).not.toHaveBeenCalled();
    const broken = context(vi.fn(async () => { throw new Error("mongo down"); }));
    expect(await new EmailReplayGate(broken.db, ["demo@example.com"]).allows(DEMO)).toBe(false);
  });
  it("설정이 꺼져 있거나 계정이 없으면 저장소를 만들지 않는다", () => {
    const { db } = context();
    const config = { redisUrl: "redis://127.0.0.1:1" } as Parameters<typeof createReplayDeps>[0];
    expect(createReplayDeps(config, db)).toBeNull();
    expect(createReplayDeps({ ...config, aiReplayMode: "replay", aiReplayUserEmails: [] }, db)).toBeNull();
    expect(createReplayDeps({ ...config, aiReplayMode: "off", aiReplayUserEmails: ["demo@example.com"] }, db)).toBeNull();
  });
});
