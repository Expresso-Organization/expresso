// 사용: node free2.mjs <사람: frontend|designer|marketer|planner> — 그 사람 세션으로 홈 새 대화에 프롬프트를 보내고 chatId를 낸다.
import { promptFor, PEOPLE } from "./prompts2.mjs";
process.env.SESSION = PEOPLE[process.argv[2]].session;
const { open, BASE, untilIdle, brief } = await import("./lib.mjs");
const { browser, page } = await open(1440, 1000);
await page.goto(BASE + "/home", { waitUntil: "networkidle" }); await page.waitForTimeout(2000);
const ta = page.locator("textarea:visible").last();
await ta.click(); await ta.fill(promptFor(process.argv[2])); await page.waitForTimeout(500); await ta.press("Enter");
await page.waitForURL(/chat=/, { timeout: 30000 });
const id = new URL(page.url()).searchParams.get("chat"); console.log("chat", id);
await page.waitForTimeout(3000);
const c = await untilIdle(page, id, 600000);
console.log(c.run?.status, "\n" + brief(c).split("\n").slice(-2).join("\n"));
await browser.close();
