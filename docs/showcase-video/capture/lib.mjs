// 촬영 공용: 문가령 쿠키로 Playwright 페이지를 연다.
import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";
const require = createRequire(import.meta.url);
const { chromium } = require(path.resolve(import.meta.dirname, "../../../services/web/node_modules/@playwright/test"));
export const BASE = process.env.SNAP_BASE ?? "http://showcase.localhost:3311";
export const API = "http://showcase.localhost:4311/api/v1";
// 계정은 환경 변수 SESSION(짧은이름, 기본 garyeong)으로 고른다.
export const session = fs.readFileSync(path.join(import.meta.dirname, `.session-${process.env.SESSION ?? "garyeong"}`), "utf8").trim();
export async function open(width = 1440, height = 900) {
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1, colorScheme: "light", locale: "ko-KR", timezoneId: "Asia/Seoul" });
  await context.addCookies([{ name: "ex_session", value: session, domain: new URL(BASE).hostname, path: "/", httpOnly: true }]);
  return { browser, context, page: await context.newPage() };
}
export const getConv = (page, id) => page.evaluate(async (id) => (await (await fetch(`/api/agent/conversations/${id}`, { cache: "no-store" })).json()).data, id);
/** 실행이 끝날 때까지(running이 아닐 때까지) 기다린다. */
export async function untilIdle(page, id, max = 600_000) {
  const t0 = Date.now();
  await page.waitForTimeout(2000);
  for (;;) {
    const c = await getConv(page, id);
    if (c?.messages?.length && c?.run && c.run.status !== "running" && c.run.status !== "queued") return c;
    if (Date.now() - t0 > max) throw new Error("시간 초과");
    await page.waitForTimeout(2000);
  }
}
export const brief = (c) => c.messages.map((m) => `[${m.role}] ${m.text.slice(0, 200)} ${m.tools.map((t) => `<${t.name}:${t.status}>`).join("")}`).join("\n");
