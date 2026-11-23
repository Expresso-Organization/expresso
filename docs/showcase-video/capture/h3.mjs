import { open } from "./lib.mjs";
const { browser, page } = await open(1440, 900);
await page.goto(process.argv[2], { waitUntil: "networkidle" }); await page.waitForTimeout(2500);
for (const f of page.frames()) console.log(f.url().slice(0, 80), await f.evaluate(() => [document.documentElement.scrollHeight, document.body?.scrollHeight]).catch(e => "x"));
console.log(await page.locator("iframe").evaluate(e => [e.getAttribute("sandbox"), e.getAttribute("srcdoc") ? "srcdoc" : e.src, e.getBoundingClientRect().height]));
await browser.close();
