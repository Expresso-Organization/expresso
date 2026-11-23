// 사용: SESSION=<이름> node qform.mjs <chatId> <제목·주제> [<누구에게>] — 「자유 생성으로 시작하기 전에」 입력 칸 질문에 답한다.
import { open, BASE, untilIdle } from "./lib.mjs";
const [id, title, who] = process.argv.slice(2);
const { browser, page } = await open(1440, 1000);
await page.goto(`${BASE}/home?chat=${id}`, { waitUntil: "networkidle" }); await page.waitForTimeout(2500);
const inputs = page.locator("input[type=text]:visible, input:not([type]):visible");
await inputs.nth(0).fill(title); if (who) await inputs.nth(1).fill(who);
await page.getByRole("button", { name: "보내기", exact: true }).first().click();
await page.waitForTimeout(3000); await untilIdle(page, id, 300000); console.log("answered");
await browser.close();
