import { open, BASE } from "./lib.mjs";
const { browser, page } = await open(1440, 1000);
await page.goto(`${BASE}/brew/${process.argv[2]}/design?view=catalog`, { waitUntil: "networkidle" }); await page.waitForTimeout(3000);
for (const t of ["유명 웹사이트", "Expresso 기본"]) {
  await page.getByText(new RegExp("^" + t)).first().click(); await page.waitForTimeout(1500);
  console.log("==", t);
  console.log(await page.locator("[class*=card]").evaluateAll(x => x.map(e => e.innerText.replace(/\n+/g, " | ").slice(0, 100))));
}
await page.screenshot({ path: "/tmp/cat2.png" });
await browser.close();
