// 시연용 방문 쌓기: 공개 사이트에 방문자 여러 명이 실제로 들어와 섹션마다 다르게 머문다.
// 분석 값은 제품의 추적(공개 사이트 iframe의 섹션 알림 → 섹션 체류)이 기록한 그대로다.
// 사용: node capture/visitors.mjs <공개 주소> <방문 수> [--seed 7] [--parallel 6]
import { createRequire } from "node:module";
const require = createRequire(new URL("../../../services/web/package.json", import.meta.url).pathname);
const { chromium } = require("@playwright/test");

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(`--${k}`); return i >= 0 ? args[i + 1] : d; };
const [url, countArg] = args;
const COUNT = Number(countArg ?? 4);
const PARALLEL = Number(opt("parallel", 6));
let seed = Number(opt("seed", 7));
const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
const pick = (a) => a[Math.floor(rnd() * a.length)];
const between = (a, b) => Math.round(a + rnd() * (b - a));

// 유입 경로: 직접 방문은 리퍼러 없이
const REFERRERS = [null, null, "https://www.linkedin.com/", "https://www.wanted.co.kr/", "https://career.channel.io/", "https://www.rallit.com/"];
// 읽는 방식: 섹션 순번마다 머무는 시간(초) 범위. 뒤로 갈수록 이탈한다.
const KINDS = [
  { name: "훑어봄", w: 0.35, stay: [[2, 4], [2, 5], [1, 3]], depth: [1, 3] },
  { name: "읽음", w: 0.45, stay: [[3, 6], [10, 22], [4, 9], [3, 7], [2, 4]], depth: [3, 5] },
  { name: "끝까지", w: 0.2, stay: [[4, 7], [16, 30], [8, 14], [5, 10], [3, 6]], depth: [5, 5] },
];
const kind = () => { const r = rnd(); let a = 0; for (const k of KINDS) { a += k.w; if (r < a) return k; } return KINDS[0]; };

const browser = await chromium.launch({ channel: "chrome" });
const plans = Array.from({ length: COUNT }, () => {
  const k = kind();
  return { kind: k, referrer: pick(REFERRERS), depth: between(k.depth[0], k.depth[1]), stays: k.stay.map(([a, b]) => between(a * 1000, b * 1000)) };
});

async function visit(plan, i) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  await page.goto(url, { waitUntil: "networkidle", ...(plan.referrer ? { referer: plan.referrer } : {}) });
  const frame = page.frames().find((f) => f !== page.mainFrame());
  // 섹션 위치: 첫 화면(맨 위)과 iframe 안의 섹션들
  const tops = await frame.evaluate(() => [0, ...[...document.querySelectorAll("section")].map((s) => s.getBoundingClientRect().top + scrollY)]);
  const n = Math.min(plan.depth, tops.length);
  for (let s = 0; s < n; s++) {
    await frame.evaluate((y) => window.scrollTo({ top: y, behavior: "instant" }), Math.max(0, tops[s] - 40));
    await page.waitForTimeout(plan.stays[Math.min(s, plan.stays.length - 1)]);
  }
  if (n >= tops.length) {
    await frame.evaluate(() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: "instant" }));
    await page.waitForTimeout(1500);
  }
  // 떠난다: pagehide가 보이던 섹션을 닫아 보낸다
  await page.goto("about:blank");
  await page.waitForTimeout(800);
  await ctx.close();
  console.log(`${i + 1}/${COUNT} ${plan.kind.name} 깊이 ${n} ${plan.referrer ?? "직접"}`);
}

for (let i = 0; i < plans.length; i += PARALLEL) {
  await Promise.all(plans.slice(i, i + PARALLEL).map((p, j) => visit(p, i + j)));
}
await browser.close();
