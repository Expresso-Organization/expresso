// 사용: node click.mjs <chatId> <버튼 글> [더 누를 글...]  — 누르고 3초 뒤 대화 요약과 보이는 버튼을 낸다.
import { open, BASE, getConv, brief } from "./lib.mjs";
const [id, ...labels] = process.argv.slice(2);
const { browser, page } = await open();
await page.goto(`${BASE}/home?chat=${id}`, { waitUntil: "networkidle" }); await page.waitForTimeout(2000);
for (const l of labels) { await page.getByText(l, { exact: true }).last().click(); await page.waitForTimeout(2500); }
await page.waitForTimeout(3000);
console.log(await page.getByRole("button").evaluateAll(b => b.filter(x => x.offsetParent).map(x => (x.getAttribute("aria-label") || x.innerText).replace(/\n/g, " ").slice(0, 40)).filter(Boolean).slice(-25)));
const c = await getConv(page, id); console.log(c.run?.status, c.messages.at(-1).text.slice(0, 200));
await page.screenshot({ path: "/tmp/click.png" });
await browser.close();
