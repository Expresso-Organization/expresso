// 사용: SESSION=<이름> node specimens.mjs <chatId> — 디자인 고르기 견본이 뜰 때까지 기다렸다가 견본(스타일 · 레이아웃 · 그래픽)을 모두 나열한다.
import { open, BASE } from "./lib.mjs";
const id = process.argv[2];
const { browser, page } = await open(1440, 1000);
await page.goto(`${BASE}/home?chat=${id}`, { waitUntil: "networkidle" });
for (let i = 0; i < 90; i++) { if (await page.locator("button[class*=specimen]").count()) break; await page.waitForTimeout(4000); }
await page.waitForTimeout(1500);
console.log(await page.locator("button[class*=specimen]").evaluateAll(x => x.map(e => e.innerText.replace(/\n+/g, " / ").slice(0, 120) + " | pressed=" + e.getAttribute("aria-pressed"))));
await page.locator("button[class*=specimen]").first().scrollIntoViewIfNeeded();
await page.screenshot({ path: `/tmp/spec-${id.slice(0,8)}.png`, fullPage: false });
await browser.close();
