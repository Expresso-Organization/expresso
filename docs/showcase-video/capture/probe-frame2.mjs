import { open } from "./lib.mjs";
const { browser, page } = await open(1440, 900);
await page.goto(process.argv[2] + "/", { waitUntil: "networkidle" }); await page.waitForTimeout(3000);
const f = page.frames().find(f => f !== page.mainFrame());
console.log(await f.evaluate(() => {
  const c = {}; document.querySelectorAll("[class]").forEach(e => e.classList.forEach(k => c[k] = (c[k] || 0) + 1));
  const s = [...document.querySelectorAll("script")].map(x => x.textContent.slice(0, 500));
  const low = [...document.querySelectorAll("body *")].filter(e => +getComputedStyle(e).opacity < 1).length;
  return JSON.stringify({ classes: Object.keys(c).filter(k => /reveal|fade|in|show|vis|anim|ready/i.test(k)).slice(0, 30), s, low });
}));
await browser.close();
