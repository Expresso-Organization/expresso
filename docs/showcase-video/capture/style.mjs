// PREFIX=look 이면 look-<이름>으로 찍는다(기본 style).
// SLUG=showcase 이면 주소가 showcase-<이름>(기본 garyeong), SESSION=<짧은이름>이면 그 계정으로 배포한다.
// 사용: node style.mjs <글자 a~f> [<포트폴리오ID> [--deploy]] — 공개 사이트 garyeong-<글자>를 style-<글자>(첫 화면)와 style-<글자>-full(문서 전체)로 찍는다.
// --deploy가 있으면 먼저 deploy.mjs로 v1 배포한다.
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import path from "node:path";
const [L, pid] = process.argv.slice(2);
const dir = import.meta.dirname;
const site = `http://${process.env.SLUG ?? "garyeong"}-${L}.site.localhost:3311`;
if (process.argv.includes("--deploy")) execFileSync("node", ["deploy.mjs", pid, `${process.env.SLUG ?? "garyeong"}-${L}`], { cwd: dir, stdio: "inherit" });
const require = createRequire(import.meta.url);
const { chromium } = require(path.resolve(dir, "../../../services/web/node_modules/@playwright/test"));
const browser = await chromium.launch({ channel: "chrome", headless: true });
const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: "ko-KR" })).newPage();
await page.goto(site + "/", { waitUntil: "networkidle" }); await page.waitForTimeout(3000);
await page.waitForTimeout(1500);
// 공개 사이트는 지면을 샌드박스 iframe에 그리므로 안쪽 문서 높이를 잰다.
let h = 0;
for (const f of page.frames()) h = Math.max(h, await f.evaluate(() => Math.max(document.documentElement.scrollHeight, document.body?.scrollHeight ?? 0)).catch(() => 0));
await browser.close();
console.log("문서 높이", h);
const env = { ...process.env, SNAP_BASE: site };
const snap = (name, height, extra = []) => execFileSync("node", ["snap.mjs", name, "/", "--session", "garyeong", "--height", String(height), "--wait", "3500", ...extra], { cwd: dir, stdio: "inherit", env });
snap(`${process.env.PREFIX ?? "style"}-${L}`, 900);
snap(`${process.env.PREFIX ?? "style"}-${L}-full`, Math.max(900, h), ["--script", "scroll-all.mjs"]);
