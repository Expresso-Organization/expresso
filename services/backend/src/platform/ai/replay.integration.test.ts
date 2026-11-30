import { randomUUID } from "node:crypto";
import { afterAll, describe, expect, it } from "vitest";
import { createStreamRedis } from "../redis.js";
import { RedisReplayStore } from "./replay.js";

const redisUrl = process.env.TEST_REDIS_URL;
const describeWithRedis = redisUrl ? describe : describe.skip;

describeWithRedis("재생 저장소 (Redis)", () => {
  const redis = createStreamRedis(redisUrl!);
  const prefix = `ai-replay-test-${randomUUID()}`;
  const store = new RedisReplayStore(redis, prefix);
  afterAll(async () => {
    const keys = await redis.keys(`${prefix}:*`);
    if (keys.length) await redis.del(...keys);
    await redis.quit();
  });

  it("저장한 값을 종류와 키로 읽고, 만료 시간을 두며, 지우면 없다", async () => {
    const tape = { version: 1, prompt: "{}", lines: [{ type: "text", text: "안녕하세요" }], recordedAt: "2026-11-30T00:00:00.000Z" };
    expect(await store.get("agent", "k1")).toBeNull();
    await store.set("agent", "k1", tape);
    await store.set("call", "k1", { data: { title: "결과" }, model: "claude-test", recordedAt: "2026-11-30T00:00:00.000Z" });
    expect(await store.get("agent", "k1")).toEqual(tape);
    expect(await store.get("call", "k1")).toMatchObject({ data: { title: "결과" } });
    const ttl = await redis.ttl(`${prefix}:agent:k1`);
    expect(ttl).toBeGreaterThan(13 * 24 * 60 * 60);
    await store.delete("agent", "k1");
    expect(await store.get("agent", "k1")).toBeNull();
    expect(await store.get("call", "k1")).not.toBeNull();
  });
});
