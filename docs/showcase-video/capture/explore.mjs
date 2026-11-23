import { open, BASE } from "./lib.mjs";
const { browser, page } = await open();
await page.goto(BASE + "/home?new=portfolio", { waitUntil: "networkidle" }); await page.waitForTimeout(2500);
console.log(page.url());
console.log(await page.getByRole("button").evaluateAll(b => b.filter(x => x.offsetParent).map(x => (x.getAttribute("aria-label") || x.innerText).replace(/\n/g, " ").slice(0, 40))));
console.log((await page.locator("main").innerText()).slice(0,800));
await page.screenshot({ path: "/tmp/explore.png" }); await browser.close();
