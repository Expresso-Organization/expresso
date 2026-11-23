// 사용: SESSION=<이름> node probe.mjs <경로> — 페이지의 프레임 · 캔버스 · 그래픽 요소를 점검한다.
import { open, BASE } from "./lib.mjs";
const { browser, page } = await open(1440, 900);
page.on("console", m => { if (["error","warning"].includes(m.type())) console.log(m.type(), m.text().slice(0,200)); });
await page.goto(BASE + process.argv[2], { waitUntil: "networkidle" });
for (const w of [1000, 4000, 8000]) { await page.waitForTimeout(w); 
  for (const f of page.frames()) console.log(w, f.url().slice(0,70), await f.evaluate(() => [...document.querySelectorAll("canvas,svg,video")].map(c => c.tagName + ":" + c.clientWidth + "x" + c.clientHeight)).catch(()=>"x")); }
await page.screenshot({ path: "/tmp/probe.png" }); await browser.close();
