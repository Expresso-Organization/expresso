// 사용: node chat-start.mjs <chatId> — 기록은 기본 선택(전부) 그대로 두고 「AI와 대화 시작」을 눌러 응답이 끝날 때까지 기다린다.
import { open, BASE, untilIdle, brief } from "./lib.mjs";
const id = process.argv[2];
const { browser, page } = await open(1440, 1000);
await page.goto(`${BASE}/home?chat=${id}`, { waitUntil: "networkidle" }); await page.waitForTimeout(2000);
await page.getByRole("button", { name: "AI와 대화 시작" }).click(); await page.waitForTimeout(3000);
const c = await untilIdle(page, id, 400000);
console.log(c.run?.status, "\n" + brief(c).split("\n").slice(-3).join("\n"));
console.log(await page.getByRole("button").evaluateAll(b => b.filter(x => x.offsetParent).map(x => (x.getAttribute("aria-label") || x.innerText).replace(/\n/g, " ").slice(0, 40)).filter(Boolean).slice(8, 22)));
await browser.close();
