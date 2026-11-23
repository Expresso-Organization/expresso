// 사용: [SESSION=<이름>] node draft.mjs <chatId> <출력.png> [<견본 이름>...] — (견본이 주어지면 고르고) 「첫 화면 보기」를 눌러 제안이 뜨면 「새 탭에서 보기」 화면을 1440×900으로 찍는다.
import { open, BASE } from "./lib.mjs";
const [id, out, ...names] = process.argv.slice(2);
const { browser, context, page } = await open(1440, 1000);
await page.goto(`${BASE}/home?chat=${id}`, { waitUntil: "networkidle" }); await page.waitForTimeout(2500);
const before = await page.getByText("새 탭에서 보기").count();
for (const t of names) { const b = page.locator("button[class*=specimen]").filter({ hasText: t }).first(); await b.scrollIntoViewIfNeeded(); await b.click(); await page.waitForTimeout(600); }
if (names.length || !before) { const go = page.getByRole("button", { name: /첫 화면 보기/ }); if (await go.count()) await go.click(); }
for (let i = 0; i < 100 && (await page.getByText("새 탭에서 보기").count()) <= before; i++) await page.waitForTimeout(4000);
await page.waitForTimeout(2000);
const link = page.getByText("새 탭에서 보기").last();
const [pop] = await Promise.all([context.waitForEvent("page"), link.click()]);
await pop.setViewportSize({ width: 1440, height: 900 }); await pop.waitForLoadState("networkidle"); await pop.waitForTimeout(4000);
await pop.screenshot({ path: out }); console.log("draft ok", out);
await browser.close();
