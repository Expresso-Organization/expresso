import { open, BASE } from "./lib.mjs";
const { browser, page } = await open();
await page.goto(BASE + "/analytics", { waitUntil: "networkidle" }); await page.waitForTimeout(2000);
await page.getByText("해설 읽기", { exact: true }).click(); await page.waitForTimeout(40000);
console.log((await page.locator("main").innerText()).split("BARISTA").pop().slice(0, 500)); await browser.close();
