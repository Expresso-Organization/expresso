// 사용: SESSION=<이름> node btns.mjs <chatId> — 대화 화면의 보이는 버튼과 마지막 메시지, 스크린샷(/tmp/btns-<id앞8>.png)
import { open, BASE, getConv, brief } from "./lib.mjs";
const id = process.argv[2];
const { browser, page } = await open(1440, 1000);
await page.goto(`${BASE}/home?chat=${id}`, { waitUntil: "networkidle" }); await page.waitForTimeout(2500);
console.log(await page.getByRole("button").evaluateAll(b => b.filter(x => x.offsetParent).map(x => (x.getAttribute("aria-label") || x.innerText).replace(/\n/g, " ").slice(0, 40)).filter(Boolean).slice(-22)));
const c = await getConv(page, id); console.log(c.run?.status, "\n" + brief(c).split("\n").slice(-3).join("\n"));
await page.screenshot({ path: `/tmp/btns-${id.slice(0,8)}.png` }); await browser.close();
