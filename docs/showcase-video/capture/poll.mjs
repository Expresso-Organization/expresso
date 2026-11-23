import { open, BASE, getConv, brief } from "./lib.mjs";
const { browser, page } = await open();
await page.goto(BASE + "/home?chat=" + process.argv[2], { waitUntil: "networkidle" }); await page.waitForTimeout(1500);
const c = await getConv(page, process.argv[2]);
console.log(c.run?.status, "\n" + brief(c).split("\n").slice(-4).join("\n"));
console.log(JSON.stringify(c.messages.at(-1).tools.map(t=>[t.name,t.status,Object.keys(t).filter(k=>/brew/.test(k))])));
await browser.close();
