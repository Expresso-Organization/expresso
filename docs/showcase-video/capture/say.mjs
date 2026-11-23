// 사용: node say.mjs <chatId> <말> — 입력창에 말을 보내고, 이어서 첫 화면 제안(새 탭에서 보기)이 새로 뜰 때까지 기다린다(최대 10분).
import { open, BASE, getConv, brief } from "./lib.mjs";
const [id, text] = process.argv.slice(2);
const { browser, page } = await open(1440, 1000);
await page.goto(`${BASE}/home?chat=${id}`, { waitUntil: "networkidle" }); await page.waitForTimeout(2500);
const before = await page.getByText("새 탭에서 보기").count();
const box = page.locator("textarea:visible").last(); await box.click(); await box.fill(text); await box.press("Enter");
await page.waitForTimeout(4000);
for (let i = 0; i < 120; i++) {
  await page.waitForTimeout(5000);
  const c = await getConv(page, id);
  if (c.run && c.run.status !== "running" && c.run.status !== "queued") { await page.reload({ waitUntil: "networkidle" }); await page.waitForTimeout(2500); if (await page.getByText("새 탭에서 보기").count() > before) break; if (i > 6) break; }
}
const c = await getConv(page, id); console.log(c.run?.status, "\n" + brief(c).split("\n").slice(-3).join("\n"));
console.log("제안 수:", await page.getByText("새 탭에서 보기").count());
await browser.close();
