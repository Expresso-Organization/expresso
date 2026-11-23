// 사용: node wall.mjs <짧은이름> <포트폴리오ID> [--site <공개 주소 http://…>] [--suffix <붙일 말>]
// 기본은 미리보기 경로(/edit/<id>/preview, 스크립트가 돌지 않는 정적 문서), --site를 주면 배포된 공개 사이트 "/"(스크립트 · 캔버스 그래픽이 돈다).
// 첫 화면(wall-<이름>)과 전체(wall-<이름>-full)로 찍는다.
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";
const [short, pid] = process.argv.slice(2);
const opt = (k) => { const i = process.argv.indexOf(`--${k}`); return i >= 0 ? process.argv[i + 1] : undefined; };
const site = opt("site"); const suffix = opt("suffix") ?? "";
const require = createRequire(import.meta.url);
const { chromium } = require(path.resolve(import.meta.dirname, "../../../services/web/node_modules/@playwright/test"));
const BASE = site ?? process.env.SNAP_BASE ?? "http://showcase.localhost:3311";
const route = site ? "/" : `/edit/${pid}/preview`;
const browser = await chromium.launch({ channel: "chrome", headless: true });
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: "ko-KR" });
await ctx.addCookies([{ name: "ex_session", value: fs.readFileSync(path.join(import.meta.dirname, `.session-${short}`), "utf8").trim(), domain: new URL(BASE).hostname, path: "/", httpOnly: true }]);
const page = await ctx.newPage();
await page.goto(BASE + route, { waitUntil: "networkidle" }); await page.waitForTimeout(4000);
let h = 0;
for (const f of page.frames()) h = Math.max(h, await f.evaluate(() => Math.max(document.documentElement.scrollHeight, document.body?.scrollHeight ?? 0)).catch(() => 0));
await browser.close();
console.log("문서 높이", h);
const snap = (name, height) => execFileSync("node", ["snap.mjs", name, route, "--session", short, "--height", String(height), "--wait", "4000"], { cwd: import.meta.dirname, stdio: "inherit", env: { ...process.env, SNAP_BASE: BASE } });
snap(`wall-${short}${suffix}`, 900);
snap(`wall-${short}${suffix}-full`, Math.max(900, h));
