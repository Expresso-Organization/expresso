// 공개 사이트를 서로 다른 방문자(새 브라우저 컨텍스트 = 새 세션 · 쿠키 없음)로 여러 번 방문한다.
// 방문 기록은 사이트의 추적 스크립트가 제품의 실제 수집 경로(/api/analytics/events)로 보낸다.
import { createRequire } from "node:module";
import path from "node:path";
const require = createRequire(import.meta.url);
const { chromium } = require(path.resolve(import.meta.dirname, "../../../services/web/node_modules/@playwright/test"));
const SITE = "http://moon-garyeong.site.localhost:3311/";
// [출처, 끝까지 스크롤하는지, 머무는 정도(초), 연락 · 링크 누르기]
const visitors = [
  ["https://www.linkedin.com/", true, 22], ["https://www.linkedin.com/", true, 16], ["https://www.linkedin.com/", false, 6],
  ["https://career.channel.io/", true, 28], ["https://career.channel.io/", true, 18], ["https://career.channel.io/", false, 9],
  ["https://www.google.com/", false, 5], ["https://www.google.com/", true, 14],
  ["https://kr.indeed.com/", true, 20], ["https://kr.indeed.com/", false, 4],
  [undefined, true, 12], [undefined, false, 7], [undefined, true, 24],
  ["https://t.co/", false, 3], ["https://github.com/", true, 15],
];
const browser = await chromium.launch({ channel: "chrome", headless: true });
async function visit([referer, full, secs], i) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: "ko-KR" });
  const page = await context.newPage();
  await page.goto(SITE, { waitUntil: "load", ...(referer ? { referer } : {}) });
  await page.waitForTimeout(1500);
  await page.mouse.move(720, 450);
  const steps = full ? 14 : 4 + (i % 3);
  for (let s = 0; s < steps; s++) { await page.mouse.wheel(0, 520); await page.waitForTimeout((secs * 1000) / steps); }
  await page.waitForTimeout(800);
  await context.close(); // 닫을 때 보이던 섹션의 체류를 마저 보낸다
  console.log("방문", i + 1, referer ?? "(직접)", full ? "끝까지" : "중간까지", secs + "s");
}
for (let i = 0; i < visitors.length; i += 3) await Promise.all(visitors.slice(i, i + 3).map((v, j) => visit(v, i + j)));
await browser.close();
