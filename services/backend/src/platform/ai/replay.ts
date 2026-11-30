import { mongoCollections } from "@expresso/database";
import type { Redis } from "ioredis";
import type { z } from "zod";
import type { RuntimeConfig } from "../../config/runtime-config.js";
import type { MongoContext } from "../mongodb.js";
import { createStreamRedis } from "../redis.js";
import { callKey, type AiCallOptions, type AiCallSpec, type AiClient, type AiResult } from "./client.js";

/**
 * 같은 입력의 AI 응답 재생.
 *
 * 지정한 계정이 앞서 한 것과 같은 호출을 다시 하면 그때 모델이 낸 결과를 내보낸다. 모델을 기다리는 시간만
 * 없앤다 — 결과는 실제 모델이 낸 것이고, 다른 입력과 다른 계정은 평소대로 모델을 부른다.
 * 파일 픽스처(`fixture.ts`)와 다른 점은 둘이다. 프로바이더를 통째로 바꾸지 않고 계정 단위로 돌고,
 * API와 Worker 두 프로세스가 함께 보도록 Redis에 둔다.
 */
export type ReplayMode = "record" | "replay";

/** 재생을 켠 계정인가. */
export interface ReplayGate { allows(userId: string | null | undefined): Promise<boolean> }

/** 이메일 목록으로 계정을 가른다. 계정마다 한 번만 읽는다. */
export class EmailReplayGate implements ReplayGate {
  readonly #emails: ReadonlySet<string>;
  readonly #known = new Map<string, boolean>();
  constructor(private readonly db: MongoContext, emails: readonly string[]) {
    this.#emails = new Set(emails.map(email => email.trim().toLowerCase()).filter(Boolean));
  }
  async allows(userId: string | null | undefined): Promise<boolean> {
    if (!userId || !this.#emails.size) return false;
    const known = this.#known.get(userId);
    if (known !== undefined) return known;
    try {
      const user = await mongoCollections(this.db.db).users.findOne({ _id: userId }, { projection: { email: 1 } });
      const allowed = !!user && this.#emails.has(user.email.toLowerCase());
      this.#known.set(userId, allowed);
      return allowed;
    } catch {
      // 읽지 못하면 재생하지 않는다. 평소 경로가 기본이다.
      return false;
    }
  }
}

export type ReplayKind = "call" | "agent";

/** 저장본을 두는 곳. 읽기 · 쓰기 실패는 저장본이 없는 것으로 다룬다 — 재생이 서비스를 멈추게 하지 않는다. */
export interface ReplayStore {
  get(kind: ReplayKind, key: string): Promise<unknown | null>;
  set(kind: ReplayKind, key: string, value: unknown): Promise<void>;
  delete(kind: ReplayKind, key: string): Promise<void>;
}

/** 저장본은 발표 · 리허설 동안만 쓴다. */
const REPLAY_TTL_SECONDS = 14 * 24 * 60 * 60;

export class RedisReplayStore implements ReplayStore {
  constructor(private readonly redis: Redis, private readonly prefix = "ai-replay") {}
  #name(kind: ReplayKind, key: string) { return `${this.prefix}:${kind}:${key}`; }
  async get(kind: ReplayKind, key: string): Promise<unknown | null> {
    try {
      const raw = await this.redis.get(this.#name(kind, key));
      return raw ? JSON.parse(raw) as unknown : null;
    } catch (error) { warn("read", error); return null; }
  }
  async set(kind: ReplayKind, key: string, value: unknown): Promise<void> {
    try { await this.redis.set(this.#name(kind, key), JSON.stringify(value), "EX", REPLAY_TTL_SECONDS); }
    catch (error) { warn("write", error); }
  }
  async delete(kind: ReplayKind, key: string): Promise<void> {
    try { await this.redis.del(this.#name(kind, key)); }
    catch (error) { warn("delete", error); }
  }
}

export class MemoryReplayStore implements ReplayStore {
  readonly rows = new Map<string, string>();
  async get(kind: ReplayKind, key: string) { const raw = this.rows.get(`${kind}:${key}`); return raw ? JSON.parse(raw) as unknown : null; }
  async set(kind: ReplayKind, key: string, value: unknown) { this.rows.set(`${kind}:${key}`, JSON.stringify(value)); }
  async delete(kind: ReplayKind, key: string) { this.rows.delete(`${kind}:${key}`); }
}

function warn(action: string, error: unknown) {
  console.warn(JSON.stringify({ level: "warn", event: "ai.replay_store_failed", action, detail: error instanceof Error ? error.message : String(error) }));
}

/** 재생을 알리는 로그. 무엇이 재생됐는지 운영에서 가려 볼 수 있어야 한다. */
export function logReplay(event: "hit" | "saved" | "dropped", kind: ReplayKind, detail: Record<string, unknown>) {
  console.info(JSON.stringify({ level: "info", event: `ai.replay_${event}`, kind, ...detail }));
}

/**
 * 조각을 흘리는 박자. 저장한 결과를 한 번에 내보내면 만들어지는 지면을 따라 그리는 화면이 건너뛴다.
 * 조각 크기는 `FixtureAiClient`의 실측(조각당 34자)을 그대로 쓴다.
 */
export interface ReplayPace { chunk: number; stepMs: number; maxMs: number }
export const CALL_PACE: ReplayPace = { chunk: 34, stepMs: 12, maxMs: 3_000 };

export async function paced(text: string, pace: ReplayPace, push: (piece: string) => void | Promise<void>): Promise<void> {
  const pieces = Math.ceil(text.length / pace.chunk);
  const wait = pieces > 0 ? Math.min(pace.stepMs, pace.maxMs / pieces) : 0;
  for (let at = 0; at < text.length; at += pace.chunk) {
    await push(text.slice(at, at + pace.chunk));
    if (wait > 0) await new Promise(resolve => setTimeout(resolve, wait));
  }
}

interface SavedCall { data: unknown; model: string; recordedAt: string }
const isSavedCall = (value: unknown): value is SavedCall => !!value && typeof value === "object" && "data" in value && typeof (value as SavedCall).model === "string";

/**
 * 구조화 호출을 저장하고 재생한다.
 *
 * `MeteredAiClient` 바깥에 씌운다 — 재생은 모델을 부르지 않았으므로 사용량 장부에 적히면 안 된다.
 * 계정을 모르는 호출(`userId` 없음)은 그대로 안쪽으로 넘긴다.
 */
export class ReplayingAiClient implements AiClient {
  constructor(
    private readonly inner: AiClient,
    private readonly store: ReplayStore,
    private readonly gate: ReplayGate,
    private readonly mode: ReplayMode,
    private readonly pace: ReplayPace = CALL_PACE,
  ) {}
  get streams(): boolean { return this.inner.streams ?? false; }
  async complete<T>(spec: AiCallSpec, schema: z.ZodType<T>, options: AiCallOptions<T> = {}): Promise<AiResult<T>> {
    if (!(await this.gate.allows(options.userId))) return this.inner.complete(spec, schema, options);
    const key = `${options.userId}:${callKey(spec, schema)}`;
    if (this.mode === "replay") {
      const saved = await this.store.get("call", key);
      // 계약이 바뀌었거나 업무 규칙에 걸리는 저장본은 쓰지 않는다. 그때는 모델을 부르고 새로 저장한다.
      const parsed = isSavedCall(saved) ? schema.safeParse(saved.data) : null;
      if (isSavedCall(saved) && parsed?.success && !options.check?.(parsed.data).length) {
        const startedAt = Date.now();
        if (options.onPartial) await paced(JSON.stringify(parsed.data), this.pace, piece => options.onPartial!(piece));
        options.onDraft?.(parsed.data);
        logReplay("hit", "call", { contract: spec.contract, key });
        return { data: parsed.data, usage: { model: saved.model, inputTokens: 0, outputTokens: 0, cacheReadTokens: 0, cacheCreationTokens: 0, costUsd: 0, durationMs: Date.now() - startedAt } };
      }
    }
    const result = await this.inner.complete(spec, schema, options);
    await this.store.set("call", key, { data: result.data, model: result.usage.model, recordedAt: new Date().toISOString() } satisfies SavedCall);
    logReplay("saved", "call", { contract: spec.contract, key });
    return result;
  }
}

export interface ReplayDeps { store: ReplayStore; gate: ReplayGate; mode: ReplayMode }

/** 설정이 재생을 켰을 때만 저장소와 문을 만든다. 꺼져 있으면 null — Redis 연결도 만들지 않는다. */
export function createReplayDeps(config: RuntimeConfig, db: MongoContext): ReplayDeps | null {
  const mode = config.aiReplayMode ?? "off";
  const emails = config.aiReplayUserEmails ?? [];
  if (mode === "off" || !emails.length) return null;
  console.info(JSON.stringify({ level: "info", event: "ai.replay_enabled", mode, accounts: emails.length }));
  return { store: new RedisReplayStore(createStreamRedis(config.redisUrl)), gate: new EmailReplayGate(db, emails), mode };
}
