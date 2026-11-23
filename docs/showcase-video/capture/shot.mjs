// 사용: SESSION=<이름> node shot.mjs <chatId> <png> [누를 글...] — 누른 뒤 화면(전체 페이지 높이)을 찍고 보이는 버튼을 낸다.
import { open, BASE } from "./lib.mjs";
const [id, png, ...labels] = process.argv.slice(2);
const { browser, page } = await open(1440, 1000);
await page.goto(`${BASE}/home?chat=${id}`, { waitUntil: "networkidle" }); await page.waitForTimeout(2500);
for (const l of labels) { await page.getByText(l, { exact: true }).last().click(); await page.waitForTimeout(2500); }
console.log(await page.getByRole("button").evaluateAll(b => b.filter(x => x.offsetParent).map(x => (x.getAttribute("aria-label") || x.innerText).replace(/\n/g, " ").slice(0, 40)).filter(Boolean).slice(-22)));
await page.screenshot({ path: png }); await browser.close();
