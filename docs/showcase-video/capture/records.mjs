// 사용: SESSION=<이름> node records.mjs <chatId> [--do] — 「담을 기록 고르기」를 열어 기록 목록을 보이고, --do면 전부(또는 --only 정규식에 맞는 것) 골라 확정한다.
import { open, BASE } from "./lib.mjs";
const id = process.argv[2];
const { browser, page } = await open(1440, 1000);
await page.goto(`${BASE}/home?chat=${id}`, { waitUntil: "networkidle" }); await page.waitForTimeout(2000);
await page.getByRole("button", { name: "담을 기록 고르기" }).click(); await page.waitForTimeout(2000);
console.log(await page.getByRole("dialog").innerText().catch(() => "no dialog"));
console.log(await page.getByRole("button").evaluateAll(b => b.filter(x => x.offsetParent).map(x => (x.getAttribute("aria-label") || x.innerText).replace(/\n/g, " ").slice(0, 40)).filter(Boolean)));
await page.screenshot({ path: `/tmp/records-${id.slice(0,8)}.png` });
await browser.close();
