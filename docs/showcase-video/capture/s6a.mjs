import { open, BASE } from "./lib.mjs";
const { browser, page } = await open();
await page.goto(`${BASE}/edit/1a0434a6-ff0e-4312-8690-b285662157a1`, { waitUntil: "networkidle" }); await page.waitForTimeout(2500);
await page.getByText("배포하기", { exact: true }).first().click(); await page.waitForTimeout(2500);
console.log(page.url()); await page.screenshot({ path: "/tmp/s6a.png" }); await browser.close();
