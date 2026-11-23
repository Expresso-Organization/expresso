// 사용: node act.mjs <chatId> <click|say> <글>  — 대화 화면에서 버튼을 누르거나 말을 보내고 실행이 끝날 때까지 기다린다.
import { open, BASE, untilIdle, brief } from "./lib.mjs";
const [id, kind, text] = process.argv.slice(2);
const { browser, page } = await open();
await page.goto(`${BASE}/home?chat=${id}`, { waitUntil: "networkidle" });
await page.waitForTimeout(1500);
const before = (await (await import("./lib.mjs")).getConv(page, id)).messages.length;
if (kind === "click") await page.getByText(text, { exact: true }).last().click();
else if (kind === "choice") { await page.getByText(text, { exact: true }).last().click(); await page.waitForTimeout(500); const send = page.getByRole("button", { name: "보내기", exact: true }).last(); if (await send.isEnabled().catch(() => false)) await send.click(); }
else { const box = page.locator("textarea:visible").last(); await box.click(); await box.pressSequentially(text, { delay: 25 }); await box.press("Enter"); }
await page.waitForTimeout(3000);
const c = await untilIdle(page, id);
console.log(c.run?.status, c.run?.error ?? "", "\n" + brief(c));
await browser.close();
