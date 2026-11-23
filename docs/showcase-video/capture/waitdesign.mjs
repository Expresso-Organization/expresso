// 사용: node waitdesign.mjs <chatId> — 디자인 단계 결과(견본 또는 첫 화면 제안)가 뜰 때까지 기다리고 마지막 대화 텍스트와 버튼을 낸다.
import { open, BASE, getConv, brief } from "./lib.mjs";
const id = process.argv[2];
const { browser, page } = await open(1440, 1000);
await page.goto(`${BASE}/home?chat=${id}`, { waitUntil: "networkidle" });
for (let i = 0; i < 120; i++) {
  if (await page.locator("button[class*=specimen]").count() || await page.getByText("새 탭에서 보기").count()) break;
  await page.waitForTimeout(5000);
  if (i % 12 === 11) await page.reload({ waitUntil: "networkidle" });
}
await page.waitForTimeout(2000);
const c = await getConv(page, id); console.log(c.run?.status, "\n" + brief(c).split("\n").slice(-2).join("\n"));
console.log(await page.locator("button[class*=specimen]").evaluateAll(x => x.map(e => e.innerText.replace(/\n+/g, " / ").slice(0, 100))));
console.log((await page.locator("main").innerText()).split("디자인").slice(-1)[0].slice(0, 1200));
await page.screenshot({ path: `/tmp/wd-${id.slice(0, 8)}.png` });
await browser.close();
