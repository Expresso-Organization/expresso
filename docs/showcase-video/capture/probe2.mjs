import { open, BASE } from "./lib.mjs";
const { browser, page } = await open(1440, 900);
page.on("console", m => console.log("console", m.type(), m.text().slice(0,300)));
page.on("pageerror", e => console.log("pageerror", e.message.slice(0,300)));
page.on("requestfailed", r => console.log("failed", r.url().slice(0,150)));
page.on("response", r => { if (/effect|\.js/.test(r.url()) && !/_next\/static/.test(r.url())) console.log("res", r.status(), r.url().slice(0,150)); });
await page.goto(BASE + process.argv[2], { waitUntil: "networkidle" }); await page.waitForTimeout(4000);
console.log(await page.evaluate(() => [typeof window.ExpressoEffects, document.querySelector(".hero-art")?.outerHTML.slice(0,200), [...document.scripts].map(s=>s.src||s.textContent.slice(0,60))]));
await browser.close();
