import { open, BASE } from "./lib.mjs";
const { browser, page } = await open();
await page.goto(BASE + "/library", { waitUntil: "networkidle" }); await page.waitForTimeout(2500);
await page.getByRole("button", { name: "데이터 분석가 문가령 포트폴리오 메뉴" }).click(); await page.waitForTimeout(500);
await page.getByText("휴지통으로", { exact: false }).first().click(); await page.waitForTimeout(800);
await page.getByRole("button", { name: "휴지통으로 옮기기" }).click(); await page.waitForTimeout(3000);
await page.screenshot({ path: "/tmp/s5a.png" }); await browser.close();
