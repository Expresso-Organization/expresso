// 사용: node catalog.mjs <brewId> <탭: "Expresso 기본"|"유명 웹사이트"> <디자인 이름> <짜임새: 사례 상세형|포스터형|글 · 목록형> [--free] [--go]
// 카탈로그에서 디자인 · 짜임새를 고르고(--go면 「이 디자인으로 만들기」까지) 눌린 상태를 /tmp/catalog-<brew앞8>.png에 남긴다.
import { open, BASE } from "./lib.mjs";
const [brew, tab, name, fmt] = process.argv.slice(2);
const { browser, page } = await open(1440, 1000);
await page.goto(`${BASE}/brew/${brew}/design?view=catalog`, { waitUntil: "networkidle" }); await page.waitForTimeout(3000);
if (process.argv.includes("--free")) { await page.getByText("자유 생성", { exact: true }).first().click(); await page.waitForTimeout(800); }
await page.getByText(fmt, { exact: true }).first().click(); await page.waitForTimeout(800);
await page.getByText(new RegExp("^" + tab)).first().click(); await page.waitForTimeout(1500);
const card = page.locator(`button[aria-label^="${name} 디자인"]`).first();
await card.scrollIntoViewIfNeeded(); await card.click(); await page.waitForTimeout(2500);
console.log("선택한 디자인:", (await page.getByText("선택한 디자인").locator("..").innerText()).replace(/\n/g, " "));
await page.screenshot({ path: `/tmp/catalog-${brew.slice(0, 8)}.png` });
if (process.argv.includes("--go")) { await page.getByRole("button", { name: /이 디자인으로 만들기/ }).click(); await page.waitForTimeout(6000); console.log("누름", new Date().toISOString(), page.url()); await page.screenshot({ path: `/tmp/catalog-go-${brew.slice(0, 8)}.png` }); }
await browser.close();
