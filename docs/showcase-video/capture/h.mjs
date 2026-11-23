import { open, BASE } from "./lib.mjs";
const { browser, page } = await open(1440, 900);
await page.goto(`${BASE}${process.argv[2]}`, { waitUntil: "networkidle" }); await page.waitForTimeout(1500);
console.log(await page.evaluate(() => Math.max(...[...document.querySelectorAll("*")].map(e => e.scrollHeight))));
await browser.close();
