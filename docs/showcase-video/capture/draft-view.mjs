// 사용: node draft-view.mjs <chatId> <출력.png> — 대화의 마지막 첫 화면 제안을 「새 탭에서 보기」 주소로 1440×900에 찍는다.
import { open, BASE } from "./lib.mjs";
const [id, out] = process.argv.slice(2);
const { browser, context, page } = await open(1440, 1000);
await page.goto(`${BASE}/home?chat=${id}`, { waitUntil: "networkidle" }); await page.waitForTimeout(2500);
const link = page.getByText("새 탭에서 보기").last();
const [pop] = await Promise.all([context.waitForEvent("page"), link.click()]);
await pop.setViewportSize({ width: 1440, height: 900 });
await pop.waitForLoadState("networkidle"); await pop.waitForTimeout(4000);
console.log(pop.url());
await pop.screenshot({ path: out });
await browser.close();
