import { open, BASE, getConv } from "./lib.mjs";
const id = "5b943fe9-3c77-4f3b-be06-fbce302fa47b";
const { browser, page } = await open();
await page.goto(`${BASE}/home?chat=${id}`, { waitUntil: "networkidle" }); await page.waitForTimeout(2500);
for (const t of ["정의서 에디토리얼", "겹친 이름 위 그래픽"]) { const b = page.locator("button[class*=specimen]").filter({ hasText: t }); await b.scrollIntoViewIfNeeded(); await b.click(); await page.waitForTimeout(800); }
await page.getByRole("button", { name: /첫 화면 보기/ }).click();
await page.waitForTimeout(5000);
await page.screenshot({ path: "/tmp/s5d.png" });
const c = await getConv(page, id); console.log(c.run?.status);
await browser.close();
