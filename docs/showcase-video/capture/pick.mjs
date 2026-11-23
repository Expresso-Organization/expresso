// 사용: SESSION=<이름> node pick.mjs <chatId> <견본 이름>... — 견본을 고르고 「첫 화면 보기」를 누른 뒤 다음 단계 버튼이 뜰 때까지 기다린다.
import { open, BASE, getConv } from "./lib.mjs";
const [id, ...names] = process.argv.slice(2);
const { browser, page } = await open(1440, 1000);
await page.goto(`${BASE}/home?chat=${id}`, { waitUntil: "networkidle" }); await page.waitForTimeout(2500);
for (const t of names) { const b = page.locator("button[class*=specimen]").filter({ hasText: t }).first(); await b.scrollIntoViewIfNeeded(); await b.click(); await page.waitForTimeout(800); }
console.log(await page.locator("button[class*=specimen]").evaluateAll(x => x.filter(e => e.getAttribute("aria-pressed") === "true").map(e => e.innerText.split("\n")[0])));
await page.getByRole("button", { name: /첫 화면 보기/ }).click();
await page.waitForTimeout(5000);
console.log(new Date().toISOString(), "첫 화면 요청");
await browser.close();
