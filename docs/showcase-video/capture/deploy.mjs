// 사용: SESSION=<이름> node deploy.mjs <포트폴리오ID> <주소> — 배포 화면에서 주소를 정하고 v1 배포를 누른다.
import { open, BASE } from "./lib.mjs";
const [pid, slug] = process.argv.slice(2);
const { browser, page } = await open();
await page.goto(`${BASE}/edit/${pid}/deploy`, { waitUntil: "networkidle" }); await page.waitForTimeout(2000);
await page.getByPlaceholder("주소를 정하세요").fill(slug); await page.waitForTimeout(1500);
await page.getByText("v1 배포", { exact: true }).first().click(); await page.waitForTimeout(8000);
console.log((await page.locator("main").innerText()).slice(0, 500).replace(/\n+/g, " | "));
await browser.close();
