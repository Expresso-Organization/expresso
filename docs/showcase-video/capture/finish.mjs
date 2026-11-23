// 사용: SESSION=<이름> node finish.mjs <chatId> — 첫 화면 제안이 뜨면 화면을 저장하고 「이 스타일 고르기」 → 「이 스타일로 만들기」를 눌러 생성을 시작한다.
import { open, BASE } from "./lib.mjs";
const id = process.argv[2];
const { browser, page } = await open(1440, 1000);
await page.goto(`${BASE}/home?chat=${id}`, { waitUntil: "networkidle" });
const pick = page.getByRole("button", { name: "이 스타일 고르기" });
for (let i = 0; i < 80 && !(await pick.count()); i++) await page.waitForTimeout(4000);
await page.waitForTimeout(2000);
await pick.last().scrollIntoViewIfNeeded();
await page.screenshot({ path: `/tmp/draft-${id.slice(0, 8)}.png` });
console.log("초안 요약:", (await page.locator("main").innerText()).split("디자인").pop().slice(0, 300).replace(/\n+/g, " | "));
if (process.argv[3] === "--look") { await browser.close(); process.exit(0); }
await pick.last().click(); await page.waitForTimeout(1500);
console.log(new Date().toISOString(), "만들기 누름");
await page.getByRole("button", { name: "이 스타일로 만들기" }).click();
await page.waitForTimeout(4000);
console.log(new Date().toISOString(), "생성 요청");
await browser.close();
