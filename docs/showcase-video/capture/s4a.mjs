import { open, BASE } from "./lib.mjs";
const { browser, page } = await open();
await page.goto(BASE + "/home", { waitUntil: "networkidle" }); await page.waitForTimeout(2000);
await page.getByRole("button", { name: "켜기", exact: true }).click(); await page.waitForTimeout(1000);
await page.getByRole("dialog").getByRole("button", { name: "켜기", exact: true }).click(); await page.waitForTimeout(3000);
await browser.close();
