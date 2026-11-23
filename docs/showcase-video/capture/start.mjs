// 사용: SESSION=<짧은이름> node start.mjs — 새 포트폴리오 「공고 없이 만들기」로 대화를 시작하고 첫 응답까지 기다린다.
import { open, BASE, untilIdle, brief } from "./lib.mjs";
const { browser, page } = await open();
await page.goto(BASE + "/home?new=portfolio", { waitUntil: "networkidle" }); await page.waitForTimeout(2000);
await page.getByText("공고 없이 만들기", { exact: true }).click();
await page.waitForTimeout(800); const ta = page.locator("textarea:visible").last(); console.log("입력:", await ta.inputValue());
if (!page.url().includes("chat=")) await ta.press("Enter");
await page.waitForURL(/chat=/, { timeout: 30000 });
const id = new URL(page.url()).searchParams.get("chat"); console.log("chat", id);
await page.waitForTimeout(3000);
const c = await untilIdle(page, id, 300000);
console.log(c.run?.status, c.run?.error ?? "", "\n" + brief(c));
await browser.close();
