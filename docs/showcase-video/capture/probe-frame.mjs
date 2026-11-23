import { open } from "./lib.mjs";
const { browser, page } = await open(1440, 900);
await page.goto(process.argv[2] + "/", { waitUntil: "networkidle" }); await page.waitForTimeout(3000);
console.log(await page.evaluate(() => { const f = document.querySelector("iframe"); return [f.getBoundingClientRect().height, document.documentElement.scrollHeight, f.getAttribute("style")]; }));
for (const f of page.frames()) console.log(f.url().slice(0, 60), await f.evaluate(() => [document.documentElement.scrollHeight, innerHeight, getComputedStyle(document.documentElement).overflowY, document.querySelectorAll("section").length]).catch(e => "x"));
await browser.close();
