import { open, BASE } from "./lib.mjs";
const { browser, page } = await open();
await page.goto(BASE + "/analytics", { waitUntil: "networkidle" }); await page.waitForTimeout(2000);
await page.getByText("지금 집계", { exact: true }).click(); await page.waitForTimeout(12000);
await page.reload({ waitUntil: "networkidle" }); await page.waitForTimeout(2500);
console.log((await page.locator("main").innerText()).slice(0, 600)); await browser.close();
