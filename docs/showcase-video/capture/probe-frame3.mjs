import { open } from "./lib.mjs";
const { browser, page } = await open(1440, 3000);
await page.goto(process.argv[2] + "/", { waitUntil: "networkidle" }); await page.waitForTimeout(4000);
const f = page.frames().find(f => f !== page.mainFrame());
console.log(await f.evaluate(() => JSON.stringify(document.getAnimations().map(a => [a.animationName || a.constructor.name, a.timeline?.constructor.name, a.playState, a.effect?.target?.className?.toString().slice(0, 30)]).slice(0, 15))));
console.log(await f.evaluate(() => [...document.styleSheets].flatMap(s => [...s.cssRules]).map(r => r.cssText).filter(t => /animation-timeline|IntersectionObserver|opacity:\s*0/.test(t)).slice(0, 8).join("\n")));
await browser.close();
