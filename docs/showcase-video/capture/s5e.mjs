import { open, BASE } from "./lib.mjs";
const { browser, context, page } = await open();
await page.goto(`${BASE}/edit/1a0434a6-ff0e-4312-8690-b285662157a1`, { waitUntil: "networkidle" }); await page.waitForTimeout(2500);
const [p2] = await Promise.all([context.waitForEvent("page", { timeout: 8000 }).catch(() => null), page.getByRole("button", { name: "미리보기" }).or(page.getByRole("link", { name: "미리보기" })).first().click()]);
await page.waitForTimeout(3000);
console.log(page.url(), p2 && p2.url());
await browser.close();
