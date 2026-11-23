// 사용: node step.mjs <chatId> — 대화에 떠 있는 다음 단계 버튼(담을 기록 고르기 → AI와 대화 시작 → 디자인 고르기)을 누르고 응답이 끝날 때까지 기다려 요약과 버튼을 낸다.
import { open, BASE, untilIdle, brief } from "./lib.mjs";
const id = process.argv[2];
const { browser, page } = await open(1440, 1000);
await page.goto(`${BASE}/home?chat=${id}`, { waitUntil: "networkidle" }); await page.waitForTimeout(2500);
for (const n of ["담을 기록 고르기", "AI와 대화 시작", "디자인 고르기"]) {
  const b = page.getByRole("button", { name: n }).last();
  if (await b.count() && await b.isEnabled().catch(() => false)) { await b.click(); console.log("누름:", n); await page.waitForTimeout(3000); const c = await untilIdle(page, id, 600000); if (n === "AI와 대화 시작") continue; if (n === "담을 기록 고르기") continue; }
}
const c = await untilIdle(page, id, 600000);
console.log(c.run?.status, "\n" + brief(c).split("\n").slice(-3).join("\n"));
console.log(await page.getByRole("button").evaluateAll(b => b.filter(x => x.offsetParent).map(x => (x.getAttribute("aria-label") || x.innerText).replace(/\n/g, " ").slice(0, 40)).filter(Boolean).slice(8, 22)));
await page.screenshot({ path: `/tmp/step-${id.slice(0, 8)}.png` });
await browser.close();
