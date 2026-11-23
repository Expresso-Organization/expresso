// 사용: node design-open.mjs <chatId> — 「디자인 고르기」를 누르고 견본 목록을 낸다.
import { open, BASE } from "./lib.mjs";
const id = process.argv[2];
const { browser, page } = await open(1440, 1000);
await page.goto(`${BASE}/home?chat=${id}`, { waitUntil: "networkidle" }); await page.waitForTimeout(2000);
if (!(await page.locator("button[class*=specimen]").count())) { await page.getByRole("button", { name: "디자인 고르기" }).click(); }
for (let i = 0; i < 90; i++) { if (await page.locator("button[class*=specimen]").count()) break; await page.waitForTimeout(4000); }
await page.waitForTimeout(1500);
console.log(await page.locator("button[class*=specimen]").evaluateAll(x => x.map(e => e.innerText.replace(/\n+/g, " / ").slice(0, 140))));
console.log(await page.locator("main").innerText().then(t => t.split("디자인").slice(-1)[0].slice(0, 1500)));
await page.locator("button[class*=specimen]").first().scrollIntoViewIfNeeded();
await page.screenshot({ path: `/tmp/spec-${id.slice(0,8)}.png` });
await browser.close();
