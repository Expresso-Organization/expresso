import { open, BASE } from "./lib.mjs";
const { browser, page } = await open();
await page.goto(BASE + "/home?chat=1b2f7233-64d4-47e4-8676-cce7f2f23f53", { waitUntil: "networkidle" }); await page.waitForTimeout(2000);
await page.getByText("기록 열기", { exact: true }).first().click(); await page.waitForTimeout(4000);
console.log(page.url()); await browser.close();
