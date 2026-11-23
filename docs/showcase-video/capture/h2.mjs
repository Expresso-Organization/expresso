import { open } from "./lib.mjs";
const { browser, page } = await open(1440, 900);
await page.goto(process.argv[2], { waitUntil: "networkidle" }); await page.waitForTimeout(2500);
console.log(page.url(), await page.evaluate(() => [document.documentElement.scrollHeight, document.body.scrollHeight]), await page.title());
await browser.close();
