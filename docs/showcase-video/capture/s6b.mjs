import { open, BASE } from "./lib.mjs";
const { browser, page } = await open();
await page.goto(`${BASE}/edit/1a0434a6-ff0e-4312-8690-b285662157a1/deploy`, { waitUntil: "networkidle" }); await page.waitForTimeout(2000);
await page.getByPlaceholder("주소를 정하세요").fill("moon-garyeong"); await page.waitForTimeout(1500);
await page.getByText("v1 배포", { exact: true }).first().click(); await page.waitForTimeout(8000);
console.log((await page.locator("main").innerText()).slice(0, 700)); await page.screenshot({ path: "/tmp/s6b.png" }); await browser.close();
