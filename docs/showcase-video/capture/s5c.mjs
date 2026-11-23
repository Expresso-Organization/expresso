import { open, BASE } from "./lib.mjs";
const { browser, page } = await open();
page.on("console", m => { if (m.type()==="error") console.log("ERR", m.text().slice(0,200)); });
await page.goto(`${BASE}/home?chat=5b943fe9-3c77-4f3b-be06-fbce302fa47b`, { waitUntil: "networkidle" }); await page.waitForTimeout(2500);
const b = page.locator("button[class*=specimen]").filter({ hasText: "정의서 에디토리얼" });
await b.scrollIntoViewIfNeeded(); await b.click(); await page.waitForTimeout(1500);
console.log(await page.locator("button[class*=specimen]").evaluateAll(x=>x.map(e=>e.innerText.slice(0,12)+"|"+e.getAttribute("aria-pressed")+"|"+e.className.slice(-30))));
await page.screenshot({ path: "/tmp/s5c.png" }); await browser.close();
