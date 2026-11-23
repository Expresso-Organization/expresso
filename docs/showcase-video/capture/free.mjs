// 사용: node free.mjs <스타일> — 홈 새 대화에 [공통 조건 + 스타일 프롬프트]를 보내고 응답이 끝날 때까지 기다려 chatId · 대화 요약 · 버튼을 낸다.
import { open, BASE, untilIdle, brief } from "./lib.mjs";
import { COMMON, STYLES } from "./prompts.mjs";
const style = process.argv[2];
const { browser, page } = await open(1440, 1000);
await page.goto(BASE + "/home", { waitUntil: "networkidle" }); await page.waitForTimeout(2000);
const ta = page.locator("textarea:visible").last();
await ta.click(); await ta.fill(COMMON + "\n" + STYLES[style]); await page.waitForTimeout(500);
await ta.press("Enter");
await page.waitForURL(/chat=/, { timeout: 30000 });
const id = new URL(page.url()).searchParams.get("chat"); console.log("chat", id);
await page.waitForTimeout(3000);
const c = await untilIdle(page, id, 600000);
console.log(c.run?.status, c.run?.error ?? "", "\n" + brief(c).split("\n").slice(-4).join("\n"));
console.log(await page.getByRole("button").evaluateAll(b => b.filter(x => x.offsetParent).map(x => (x.getAttribute("aria-label") || x.innerText).replace(/\n/g, " ").slice(0, 40)).filter(Boolean).slice(8, 24)));
await browser.close();
